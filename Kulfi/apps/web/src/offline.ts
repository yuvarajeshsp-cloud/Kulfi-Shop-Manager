import Dexie, { type Table } from "dexie";
export type State = "pending" | "syncing" | "synced" | "failed" | "conflict";
export type Operation = {
  id: string;
  scope: string;
  version: number;
  dependencies: string[];
  state: State;
  payload: unknown;
};
type Sealed = { sealed: 1; iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
type KeyRow = { scope: string; key: CryptoKey };
const sealed = (v: unknown): v is Sealed =>
  !!v && typeof v === "object" && (v as Sealed).sealed === 1;
export class Local extends Dexie {
  outbox!: Table<Operation, string>;
  drafts!: Table<{ id: string; scope: string; value: unknown }, string>;
  preferences!: Table<{ key: string; value: string }, string>;
  cache!: Table<
    { scope: string; key: string; value: unknown },
    [string, string]
  >;
  meta!: Table<{ scope: string; lastSync: number }, string>;
  keys!: Table<KeyRow, string>;
  private active = new Map<string, CryptoKey>();
  private writes = new Map<string, Promise<void>>();
  constructor(name = "kulfi-v1") {
    super(name);
    this.version(1).stores({
      outbox: "id,[scope+state],scope",
      drafts: "id,scope",
      preferences: "key",
      cache: "[scope+key],scope",
      meta: "scope",
    });
    this.version(2).stores({ keys: "scope" });
  }
  async activate(scope: string) {
    let row = await this.keys.get(scope);
    if (!row) {
      const key = await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
      await this.transaction("rw", this.keys, async () => {
        row = await this.keys.get(scope);
        if (!row) {
          row = { scope, key };
          await this.keys.add(row);
        }
      });
    }
    if (!row) throw Error("failed");
    this.active.set(scope, row.key);
    // Upgrade legacy plaintext only after the same account has authenticated.
    for (const op of await this.outbox.where({ scope }).toArray()) {
      if (!sealed(op.payload))
        await this.outbox.update(op.id, {
          payload: await this.encrypt(scope, "op:" + op.id, op.payload),
        });
    }
    for (const d of await this.drafts.where({ scope }).toArray()) {
      if (!sealed(d.value))
        await this.drafts.update(d.id, {
          value: await this.encrypt(scope, "op:" + d.id, d.value),
        });
    }
    const legacy = await this.preferences
      .where("key")
      .startsWith(scope + ":collection:")
      .toArray();
    for (const p of legacy) {
      const key = p.key.slice(scope.length + 1);
      await this.write(scope, key, JSON.parse(p.value));
      await this.preferences.delete(p.key);
    }
    const cache = await this.cache.where({ scope }).toArray();
    for (const c of cache)
      if (!sealed(c.value))
        await this.cache.put({
          ...c,
          value: await this.encrypt(scope, "cache:" + c.key, c.value),
        });
  }
  deactivate(scope: string) {
    this.active.delete(scope);
  }
  private async encrypt(
    scope: string,
    purpose: string,
    value: unknown,
  ): Promise<Sealed> {
    const key = this.active.get(scope);
    if (!key) throw Error("needOnline");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: new TextEncoder().encode(scope + "|" + purpose),
      },
      key,
      new TextEncoder().encode(JSON.stringify(value)),
    );
    return { sealed: 1, iv, data };
  }
  private async decrypt(
    scope: string,
    purpose: string,
    value: unknown,
  ): Promise<unknown> {
    const key = this.active.get(scope);
    if (!key || !sealed(value)) throw Error("needOnline");
    const data = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: value.iv,
        additionalData: new TextEncoder().encode(scope + "|" + purpose),
      },
      key,
      value.data,
    );
    return JSON.parse(new TextDecoder().decode(data));
  }
  async read<T>(scope: string, key: string): Promise<T | undefined> {
    const row = await this.cache.get([scope, key]);
    return row
      ? ((await this.decrypt(scope, "cache:" + key, row.value)) as T)
      : undefined;
  }
  async write(scope: string, key: string, value: unknown) {
    const token = scope + "|" + key,
      previous = this.writes.get(token) || Promise.resolve();
    const write = previous
      .catch(() => {})
      .then(async () => {
        const cipher = await this.encrypt(scope, "cache:" + key, value);
        await this.cache.put({ scope, key, value: cipher });
      });
    this.writes.set(token, write);
    try {
      await write;
    } finally {
      if (this.writes.get(token) === write) this.writes.delete(token);
    }
  }
  async remove(scope: string, key: string) {
    await this.writes.get(scope + "|" + key)?.catch(() => {});
    await this.cache.delete([scope, key]);
  }
  async hasWork(scope: string) {
    await Promise.allSettled([...this.writes.values()]);
    return (
      (await this.outbox
        .where({ scope })
        .filter((o) => o.state !== "synced")
        .count()) > 0 ||
      (await this.cache
        .where({ scope })
        .filter(
          (c) => c.key.startsWith("draft:") || c.key.startsWith("collection:"),
        )
        .count()) > 0
    );
  }
  async clearSessionCache(scope: string) {
    await this.remove(scope, "assigned");
    this.deactivate(scope);
  }
  async operations(scope: string): Promise<Operation[]> {
    const rows = await this.outbox.where({ scope }).toArray();
    return Promise.all(
      rows.map(async (op) => ({
        ...op,
        payload: await this.decrypt(scope, "op:" + op.id, op.payload),
      })),
    );
  }
  async save(
    scope: string,
    payload: unknown,
    version: number,
    dependencies: string[] = [],
    id: string = crypto.randomUUID(),
  ) {
    const cipher = await this.encrypt(scope, "op:" + id, payload);
    await this.transaction("rw", this.drafts, this.outbox, async () => {
      for (const dep of dependencies)
        if ((await this.outbox.get(dep))?.scope !== scope)
          throw Error("dependency");
      await this.drafts.put({ scope, value: cipher, id });
      await this.outbox.add({
        id,
        scope,
        payload: cipher,
        version,
        dependencies,
        state: "pending",
      });
    });
    void requestSync();
    return id;
  }
  async flush(
    scope: string,
    send: (op: Operation) => Promise<"synced" | "failed" | "conflict">,
  ) {
    const replay = async () => {
      const ops = await this.operations(scope);
      const byId = new Map(ops.map((op) => [op.id, op])),
        ordered = new Set<Operation>(),
        visiting = new Set<string>();
      function include(op: Operation) {
        if (ordered.has(op)) return;
        if (visiting.has(op.id)) throw Error("dependency");
        visiting.add(op.id);
        for (const id of op.dependencies) {
          const parent = byId.get(id);
          if (parent) include(parent);
        }
        visiting.delete(op.id);
        ordered.add(op);
      }
      ops.forEach(include);
      for (const op of ordered) {
        if (["synced", "conflict"].includes(op.state)) continue;
        const refs = await this.outbox.bulkGet(op.dependencies);
        if (refs.some((r) => r?.state !== "synced")) continue;
        await this.outbox.update(op.id, { state: "syncing" });
        let state: State;
        try {
          state = await send(op);
        } catch {
          state = "failed";
        }
        await this.transaction(
          "rw",
          this.drafts,
          this.outbox,
          this.meta,
          async () => {
            await this.outbox.update(op.id, { state });
            if (state === "synced") {
              await this.drafts.delete(op.id);
              await this.meta.put({ scope, lastSync: Date.now() });
            }
          },
        );
      }
    };
    return globalThis.navigator?.locks
      ? navigator.locks.request("kulfi:" + scope, replay)
      : replay();
  }
  async discard(scope: string, id: string) {
    const remove = async () =>
      this.transaction("rw", this.outbox, this.drafts, async () => {
        const rows = await this.outbox.where({ scope }).toArray();
        const target = rows.find((r) => r.id === id);
        if (!target || target.state === "synced" || target.state === "syncing")
          throw Error("changed");
        const ids = new Set([id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const row of rows)
            if (row.dependencies.some((d) => ids.has(d)) && !ids.has(row.id)) {
              if (row.state === "synced" || row.state === "syncing")
                throw Error("changed");
              ids.add(row.id);
              changed = true;
            }
        }
        await this.outbox.bulkDelete([...ids]);
        await this.drafts.bulkDelete([...ids]);
      });
    return globalThis.navigator?.locks
      ? navigator.locks.request("kulfi:" + scope, remove)
      : remove();
  }
}
async function requestSync() {
  try {
    const sw = await globalThis.navigator?.serviceWorker?.ready;
    const sync = (
      sw as
        | (ServiceWorkerRegistration & {
            sync?: { register: (tag: string) => Promise<void> };
          })
        | undefined
    )?.sync;
    if (sync) await sync.register("kulfi-outbox");
  } catch {
    /* Active-app replay remains available. */
  }
}
export const db = new Local();
