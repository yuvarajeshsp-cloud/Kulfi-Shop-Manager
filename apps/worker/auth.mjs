import { tables, backupFormat } from "../../packages/shared/archive.ts";
import { periods } from "../../packages/shared/reports.ts";
import { reasons } from "../../packages/shared/settlement.ts";
import { reportSchemas, reportRequest } from "./reports.mjs";
import { restockSchemas, restockRequest } from "./restock.mjs";
import { financeSchemas, financeRequest } from "./finance.mjs";
import { shopLossSchemas, shopLossRequest } from "./shop-loss.mjs";
import { settlementSchemas, settlementRequest } from "./settlement.mjs";
import { dailySchemas, dailyRequest } from "./daily.mjs";
import { stockRequest, stockSchemas } from "./inventory.mjs";
import { supplierRequest, supplierSchemas } from "./suppliers.mjs";
import { catalogSchemas, catalogRequest } from "./catalog.mjs";
import { kioskSchemas, kioskRequest } from "./kiosk.mjs";
import { payrollSchemas, payrollRequest } from "./payroll.mjs";
import {
  name,
  mobile,
  email,
  locale,
  setup,
  firstIssue,
} from "../../packages/shared/registration.ts";
import { z } from "zod";
const uuid = () => crypto.randomUUID();
const bytes = (s) => new TextEncoder().encode(s);
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
const hash = async (s) => hex(await crypto.subtle.digest("SHA-256", bytes(s)));
// Constant-time string compare, for secrets held as plain text (dev password).
const sameSecret = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++)
    diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};
async function derive(pepper, secret, salt = uuid()) {
  if (!pepper || !/^[a-f0-9]{64}$/.test(pepper)) throw Error("authConfig");
  const key = await crypto.subtle.importKey(
    "raw",
    bytes(secret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytes(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  const mac = await crypto.subtle.importKey(
    "raw",
    bytes(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return "p2:" + salt + ":" + hex(await crypto.subtle.sign("HMAC", mac, bits));
}
// Private readiness check, independent of user credentials and all writes.
export async function checkAuth(env) {
  if (!["standalone", "chatgpt"].includes(env.KULFI_AUTH_MODE))
    throw Error("authConfig");
  const probe = uuid();
  const encoded = await derive(env.KULFI_AUTH_PEPPER, probe);
  if (
    encoded !==
    (await derive(env.KULFI_AUTH_PEPPER, probe, encoded.split(":")[1]))
  )
    throw Error("authConfig");
  await env.DB.batch(
    [
      "auth_installation",
      "franchises",
      "users",
      "devices",
      "auth_sessions",
      "auth_limits",
    ].map((t) => env.DB.prepare("SELECT 1 FROM " + t + " LIMIT 1")),
  );
}
const pin = z.string().regex(/^\d{6}$/);
const salary = {
  basis: z.enum(["daily", "monthly"]),
  paise: z.number().int().min(0).max(9999999999),
};
const uid = z.uuid();
const version = z.number().int().positive();
const schemas = {
  ...reportSchemas,
  ...restockSchemas,
  ...financeSchemas,
  ...catalogSchemas,
  ...stockSchemas,
  ...supplierSchemas,
  ...dailySchemas,
  ...settlementSchemas,
  syncOperation: z.discriminatedUnion("type", [
    z.strictObject({
      type: z.literal("acknowledge"),
      body: dailySchemas.acknowledge.strict(),
    }),
    z.strictObject({
      type: z.literal("reportReturns"),
      body: dailySchemas.reportReturns.strict(),
    }),
    z.strictObject({
      type: z.literal("submitDay"),
      body: settlementSchemas.submitDay.strict(),
    }),
    z.strictObject({
      type: z.literal("bill"),
      body: kioskSchemas.bill.strict(),
    }),
    z.strictObject({
      type: z.literal("voidBill"),
      body: kioskSchemas.voidBill.strict(),
    }),
  ]),
  ...kioskSchemas,
  ...payrollSchemas,
  ...shopLossSchemas,
  setup,
  developerSetup: z.object({
    token: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),
    name,
    email,
    password: setup.shape.password,
  }),
  developers: z.object({}),
  revokeDeveloper: z.object({ id: uid }),
  devInfo: z.object({}),
  login: z.object({
    login: z.union([mobile, email]),
    secret: z.string().min(1).max(128),
    role: z.enum(["owner", "staff"]),
  }),
  create: z.object({
    name,
    mobile,
    pin,
    ...salary,
    joined: z.iso.date(),
    hours: z.union([0, 8, 12, 24].map((n) => z.literal(n))),
  }),
  salary: z.object({ id: uid, version, ...salary }),
  status: z.object({
    id: uid,
    version,
    status: z.enum(["disabled", "active"]),
  }),
  reset: z.object({ id: uid, version, pin }),
  revoke: z.object({ id: uid }),
  language: z.object({ locale }),
  defaults: z.object({ locale }),
  session: z.object({}),
  logout: z.object({}),
  team: z.object({}),
  profile: z.object({}),
  lossPresets: z.object({}),
  setTrackLosses: z.object({ version, on: z.boolean() }),
  setLossPresets: z.object({
    version,
    items: z
      .array(z.strictObject({ label: name, reason: z.enum(reasons) }))
      .max(80),
  }),
  businessBackup: z.object({ current: z.string().min(1).max(128) }),
  kioskUnlock: z.object({ secret: z.string().min(1).max(128) }),
  kioskLock: z.object({ code: z.string().regex(/^\d{4}$/) }),
  savePrefs: z.object({
    reportPeriod: z.strictObject({
      preset: z.enum(periods),
      range: z.tuple([z.iso.date(), z.iso.date()]).optional(),
    }),
  }),
  kioskExit: z.object({ code: z.string().regex(/^\d{4}$/) }),
  saveProfile: z.object({
    version,
    name,
    address: z.string().trim().max(300),
    contact: z.string().trim().max(100),
    logo: z.union([
      z.literal(""),
      z
        .string()
        .max(48000)
        .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
    ]),
  }),
  changePass: z.object({
    current: z.string().min(1).max(128),
    password: setup.shape.password,
  }),
  lease: z.object({
    id: uid,
    version,
    hours: z.union([0, 8, 12, 24].map((n) => z.literal(n))),
  }),
};
function answer(data, status = 200, cookie) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (cookie !== undefined)
    headers["Set-Cookie"] =
      "__Host-kulfi=" +
      cookie +
      "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
      (cookie ? 86400 : 0);
  return Response.json(data, { status, headers });
}
const fail = (error = "denied", status = 403) => answer({ error }, status);
const touch =
  "version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export async function handle(request, env) {
  try {
    const url = new URL(request.url),
      path = url.pathname.slice(5);
    if (!Object.hasOwn(schemas, path)) return fail("invalid", 404);
    // "chatgpt" (default): ChatGPT Sites injects the signed-in identity.
    // "standalone": own Cloudflare account; app credentials are the only gate.
    // Fail closed: a missing or unknown mode must never fall back to trusting
    // a client-supplied identity header or an open first-run setup.
    if (!["standalone", "chatgpt"].includes(env.KULFI_AUTH_MODE))
      return fail("authConfig", 503);
    const standalone = env.KULFI_AUTH_MODE === "standalone";
    const identity = standalone
      ? "standalone"
      : request.headers.get("oai-authenticated-user-id");
    if (
      !identity ||
      request.method !== "POST" ||
      request.headers.get("origin") !== url.origin ||
      request.headers.get("content-type") !== "application/json" ||
      request.headers.get("x-kulfi") !== "1"
    )
      return fail();
    const body = await request.text();
    if (
      body.length >
      (path === "setLossPresets" ||
      path === "syncOperation" ||
      path === "bill" ||
      path === "purchase" ||
      path === "allocate" ||
      path === "reportReturns" ||
      Object.hasOwn(settlementSchemas, path)
        ? 250000
        : path === "product" || path === "saveProfile"
          ? 56000
          : 4096)
    )
      return fail("invalid", 400);
    const parsed = (
      path === "syncOperation" ? schemas[path] : schemas[path].strict()
    ).safeParse(JSON.parse(body));
    if (!parsed.success) {
      if (path === "reportReturns") return fail("returnError", 400);
      if (path === "setup") return fail(firstIssue(parsed.error.issues), 400);
      if (path === "login") return fail("badLogin", 400);
      if (path === "create" && parsed.error.issues[0]?.path[0] === "mobile")
        return fail("mobileError", 400);
      return fail("invalid", 400);
    }
    const b = parsed.data,
      principal = await hash(identity),
      db = env.DB;
    const q = (sql, ...args) =>
      args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
    const one = (...args) => q(...args).first();
    const timestamp = Date.now(),
      iso = new Date(timestamp).toISOString();
    const sessionHash = await hash(
      request.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)__Host-kulfi=([a-f0-9]{64})(?:;|$)/)?.[1] || "",
    );
    const install = await one("SELECT * FROM auth_installation WHERE id=1");
    if (path === "logout") {
      await q(
        "DELETE FROM auth_sessions WHERE token_hash=? AND principal_hash=?",
        sessionHash,
        principal,
      ).run();
      return answer({ ok: true }, 200, "");
    }
    if (!install && path === "session") return answer({ setup: true });
    if (path === "setup") {
      if (install || (await one("SELECT id FROM franchises LIMIT 1")))
        return fail("changed", 409);
      // Without a platform identity, only the holder of the setup link may
      // claim the owner account.
      if (standalone) {
        const token = env.KULFI_SETUP_TOKEN;
        const given = request.headers.get("x-setup-token") || "";
        if (
          !token ||
          token.length < 32 ||
          (await hash(given)) !== (await hash(token))
        )
          return fail("setupLink", 403);
      }
      const f = uuid(),
        u = uuid(),
        encoded = await derive(env.KULFI_AUTH_PEPPER, b.password);
      await db.batch([
        q(
          "INSERT INTO franchises(id,name,default_locale,timezone,status) VALUES(?,?,?,'Asia/Kolkata','active')",
          f,
          b.business,
          b.locale,
        ),
        q(
          "INSERT INTO users(id,franchise_id,role,name,mobile,email,auth_ref,status) VALUES(?,?,'owner',?,?,?,?,'active')",
          u,
          f,
          b.name,
          b.mobile,
          b.email,
          encoded,
        ),
        q("INSERT INTO auth_installation VALUES(1,?,?,?)", f, u, principal),
        // Hidden unpaid seller profile so the owner can take a sales day.
        q(
          "INSERT INTO staff_profiles(id,franchise_id,created_by,user_id,salary_type,salary_paise,joining_date) VALUES(?,?,?,?,'monthly',0,'2000-01-01')",
          uuid(),
          f,
          u,
          u,
        ),
      ]);
      return answer({ ok: true });
    }
    if (!install) return fail();
    const f = install.franchise_id;
    const dev = request.headers.get("x-device");
    if (!uid.safeParse(dev).success) return fail("invalid", 400);
    // A developer admin joins through a one-time invite link; the account has
    // the owner role (so every owner action is allowed and recorded under its
    // own name) and is listed in developers. The owner can remove it.
    if (path === "developerSetup") {
      const bucket = await hash("devsetup|" + dev);
      const limit = await one(
        "INSERT INTO auth_limits(bucket,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING attempts",
        bucket,
        timestamp + 900000,
        timestamp,
        timestamp,
      );
      if (limit.attempts > 5) return fail("locked", 429);
      const token = await hash(b.token);
      const invite = await one(
        "SELECT 1 ok FROM developer_invites WHERE token_hash=? AND franchise_id=? AND used_at IS NULL AND expires_ms>?",
        token,
        f,
        timestamp,
      );
      if (!invite) return fail("devLink", 403);
      if (
        await one(
          "SELECT 1 FROM users WHERE franchise_id=? AND email=? COLLATE NOCASE",
          f,
          b.email,
        )
      )
        return fail("emailTaken", 409);
      const id = uuid();
      const results = await db.batch([
        q(
          "UPDATE developer_invites SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_ms>?",
          iso,
          token,
          timestamp,
        ),
        q(
          "INSERT INTO users(id,franchise_id,created_by,role,name,email,auth_ref,status) SELECT ?,?,?,'owner',?,?,?,'active' WHERE changes()=1",
          id,
          f,
          install.owner_id,
          b.name,
          b.email,
          await derive(env.KULFI_AUTH_PEPPER, b.password),
        ),
        q(
          "INSERT INTO developers(franchise_id,user_id) SELECT ?,? WHERE EXISTS(SELECT 1 FROM users WHERE franchise_id=? AND id=?)",
          f,
          id,
          f,
          id,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,'users',?,'developer_joined',? WHERE EXISTS(SELECT 1 FROM developers WHERE franchise_id=? AND user_id=?)",
          uuid(),
          f,
          id,
          id,
          JSON.stringify({ name: b.name, email: b.email }),
          f,
          id,
        ),
      ]);
      return results[2].meta.changes
        ? answer({ ok: true })
        : fail("devLink", 403);
    }
    const publicUser = (u) => ({
      id: u.id,
      role: u.role,
      name: u.name,
      locale: u.preferred_locale || u.default_locale,
      franchise: f,
      device: u.device,
      until: u.offline_until,
      ...(u.role === "owner" ? { defaultLocale: u.default_locale } : {}),
      ...(u.developer ? { developer: true } : {}),
      ...(u.kiosk_ref ? { kiosk: true } : {}),
      prefs: (() => {
        try {
          return JSON.parse(u.prefs || "{}");
        } catch {
          return {};
        }
      })(),
    });
    if (path === "login") {
      const bucket = await hash(f + "|" + b.login);
      const limit = await one(
        "INSERT INTO auth_limits(bucket,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING attempts",
        bucket,
        timestamp + 900000,
        timestamp,
        timestamp,
      );
      if (limit.attempts > 5) return fail("locked", 429);
      // Platform developer access is on by default: with KULFI_DEV_EMAIL and
      // KULFI_DEV_PASSWORD set in Cloudflare, that login creates its developer
      // account on first sign-in. It is visible to the owner, who can remove
      // it; once removed (the user row stays, disabled) it is not recreated.
      if (
        standalone &&
        b.role === "owner" &&
        env.KULFI_DEV_EMAIL &&
        env.KULFI_DEV_PASSWORD &&
        b.login.toLowerCase() === env.KULFI_DEV_EMAIL.toLowerCase() &&
        sameSecret(b.secret, env.KULFI_DEV_PASSWORD) &&
        !(await one(
          "SELECT 1 FROM users WHERE franchise_id=? AND email=? COLLATE NOCASE",
          f,
          env.KULFI_DEV_EMAIL,
        ))
      ) {
        const id = uuid();
        await db
          .batch([
            q(
              "INSERT INTO users(id,franchise_id,created_by,role,name,email,auth_ref,status) VALUES(?,?,?,'owner',?,?,?,'active')",
              id,
              f,
              install.owner_id,
              env.KULFI_DEV_NAME || "Developer",
              env.KULFI_DEV_EMAIL,
              await derive(env.KULFI_AUTH_PEPPER, env.KULFI_DEV_PASSWORD),
            ),
            q(
              "INSERT INTO developers(franchise_id,user_id) VALUES(?,?)",
              f,
              id,
            ),
            q(
              "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'users',?,'developer_joined',?)",
              uuid(),
              f,
              id,
              id,
              JSON.stringify({
                name: env.KULFI_DEV_NAME || "Developer",
                email: env.KULFI_DEV_EMAIL,
                source: "platform",
              }),
            ),
          ])
          .catch(() => {});
      }
      const u = await one(
        "SELECT u.*,f.default_locale,p.offline_hours,(SELECT data FROM user_prefs x WHERE x.franchise_id=u.franchise_id AND x.user_id=u.id) prefs FROM users u JOIN franchises f ON f.id=u.franchise_id LEFT JOIN staff_profiles p ON p.franchise_id=u.franchise_id AND p.user_id=u.id WHERE u.franchise_id=? AND u.role=? AND (u.mobile=? OR (u.role='owner' AND u.email=? COLLATE NOCASE)) AND u.status='active' AND f.status='active'",
        f,
        b.role,
        b.login,
        b.login,
      );
      const check = await derive(
        env.KULFI_AUTH_PEPPER,
        b.secret,
        u?.auth_ref?.split(":")[1],
      );
      const expected = u?.auth_ref || "";
      const developer =
        u?.role === "owner" && u.id !== install.owner_id
          ? !!(await one(
              "SELECT 1 FROM developers WHERE franchise_id=? AND user_id=?",
              f,
              u.id,
            ))
          : false;
      let diff = expected.length ^ check.length;
      for (let i = 0; i < check.length; i++)
        diff |= check.charCodeAt(i) ^ expected.charCodeAt(i);
      if (
        !u ||
        diff ||
        (u.role === "owner" &&
          (principal !== install.principal_hash ||
            (u.id !== install.owner_id && !developer)))
      )
        return fail("badLogin", 401);
      const deviceKey = await hash(f + ":" + u.id + ":" + dev);
      const previous = await one(
        "SELECT id,revoked_at FROM devices WHERE franchise_id=? AND device_key=?",
        f,
        deviceKey,
      );
      if (previous?.revoked_at) return fail("revoked");
      const device = previous?.id || uuid(),
        token = hex(crypto.getRandomValues(new Uint8Array(32)));
      const until =
        u.role === "staff" && u.offline_hours
          ? new Date(timestamp + u.offline_hours * 3600000).toISOString()
          : null;
      const ttl = u.role === "staff" ? 86400000 : 28800000;
      const results = await db.batch([
        q(
          "DELETE FROM auth_limits WHERE bucket=? OR until_ms<=?",
          bucket,
          timestamp,
        ),
        q(
          "DELETE FROM auth_sessions WHERE expires<=? OR token_hash=? OR (franchise_id=? AND device_id=?)",
          timestamp,
          sessionHash,
          f,
          device,
        ),
        previous
          ? q(
              "UPDATE devices SET last_seen=?,offline_until=?," +
                touch +
                " WHERE franchise_id=? AND id=? AND revoked_at IS NULL",
              iso,
              until,
              f,
              device,
            )
          : q(
              "INSERT INTO devices(id,franchise_id,created_by,user_id,device_key,offline_until,last_seen) VALUES(?,?,?,?,?,?,?)",
              device,
              f,
              u.id,
              u.id,
              deviceKey,
              until,
              iso,
            ),
        q(
          "INSERT INTO auth_sessions(token_hash,principal_hash,franchise_id,user_id,device_id,expires) SELECT ?,?,u.franchise_id,u.id,d.id,? FROM users u JOIN devices d ON d.franchise_id=u.franchise_id AND d.user_id=u.id WHERE u.franchise_id=? AND u.id=? AND d.id=? AND d.revoked_at IS NULL AND u.status='active' AND u.auth_ref=?",
          await hash(token),
          principal,
          timestamp + ttl,
          f,
          u.id,
          device,
          u.auth_ref,
        ),
      ]);
      if (!results[3].meta.changes) return fail("revoked");
      return answer(
        {
          user: publicUser({ ...u, developer, device, offline_until: until }),
        },
        200,
        token,
      );
    }
    const u = await one(
      `SELECT u.id,u.name,u.role,u.preferred_locale,f.default_locale,d.id device,d.device_key,d.offline_until,s.kiosk_ref,
 (SELECT data FROM user_prefs x WHERE x.franchise_id=u.franchise_id AND x.user_id=u.id) prefs,
 EXISTS(SELECT 1 FROM developers x WHERE x.franchise_id=u.franchise_id AND x.user_id=u.id) developer
 FROM auth_sessions s JOIN users u ON u.id=s.user_id AND u.franchise_id=s.franchise_id
 JOIN devices d ON d.id=s.device_id AND d.franchise_id=s.franchise_id AND d.user_id=u.id
 JOIN franchises f ON f.id=u.franchise_id
 WHERE s.franchise_id=? AND s.token_hash=? AND s.principal_hash=? AND s.expires>? AND f.status='active' AND u.status='active' AND d.revoked_at IS NULL`,
      f,
      sessionHash,
      principal,
      timestamp,
    );
    if (!u || u.device_key !== (await hash(f + ":" + u.id + ":" + dev))) {
      // Session discovery can report signed-out without a gateway authentication challenge.
      if (path === "session") return answer({ signedIn: false });
      return fail("expired", 401);
    }
    if (path === "session") return answer({ user: publicUser(u) });
    // A kiosk-locked sign-in may only bill until the exit code or the owner's
    // password clears the lock, whatever the browser shows.
    const kioskPaths = [
      "kioskLock",
      "kioskExit",
      "kioskUnlock",
      "language",
      "bill",
      "voidBill",
      "daily",
      "syncOperation",
      "assigned",
      "acknowledge",
    ];
    if (u.kiosk_ref && !kioskPaths.includes(path))
      return fail("kioskLocked", 423);
    if (path === "kioskLock") {
      await q(
        "UPDATE auth_sessions SET kiosk_ref=? WHERE token_hash=? AND franchise_id=?",
        await hash(sessionHash + ":" + b.code),
        sessionHash,
        f,
      ).run();
      return answer({ ok: true });
    }
    if (path === "kioskExit") {
      const bucket = await hash("kioskexit|" + sessionHash);
      const limit = await one(
        "INSERT INTO auth_limits(bucket,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING attempts",
        bucket,
        timestamp + 900000,
        timestamp,
        timestamp,
      );
      if (limit.attempts > 5) return fail("locked", 429);
      if (
        u.kiosk_ref &&
        !sameSecret(await hash(sessionHash + ":" + b.code), u.kiosk_ref)
      )
        return fail("kiosk_wrongCode", 400);
      await q(
        "UPDATE auth_sessions SET kiosk_ref=NULL WHERE token_hash=? AND franchise_id=?",
        sessionHash,
        f,
      ).run();
      return answer({ ok: true, wasLocked: !!u.kiosk_ref });
    }
    if (path === "syncOperation") {
      if (u.role !== "staff") return fail();
      const args = { path: b.type, b: b.body, f, u, q, db, answer, fail, hash };
      if (Object.hasOwn(kioskSchemas, b.type)) return await kioskRequest(args);
      return b.type === "submitDay"
        ? await settlementRequest(args)
        : await dailyRequest(args);
    }
    if (
      path === "submitDay" ||
      path === "assigned" ||
      path === "acknowledge" ||
      (path === "reportReturns" && u.role === "staff")
    ) {
      if (u.role !== "staff") return fail();
      if (path === "submitDay")
        return await settlementRequest({
          path,
          b,
          f,
          u,
          q,
          db,
          answer,
          fail,
          hash,
        });
      return await dailyRequest({ path, b, f, u, q, db, answer, fail, hash });
    }
    // A forgotten kiosk exit code is cleared with the owner's password,
    // so staff cannot leave a kiosk the owner locked.
    if (path === "kioskUnlock") {
      const bucket = await hash("kiosk|" + f + u.id);
      const limit = await one(
        "INSERT INTO auth_limits(bucket,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING attempts",
        bucket,
        timestamp + 900000,
        timestamp,
        timestamp,
      );
      if (limit.attempts > 5) return fail("locked", 429);
      const owner = await one(
        "SELECT auth_ref FROM users WHERE franchise_id=? AND id=? AND role='owner' AND status='active'",
        f,
        install.owner_id,
      );
      const expected = owner?.auth_ref || "";
      const check = await derive(
        env.KULFI_AUTH_PEPPER,
        b.secret,
        expected.split(":")[1],
      );
      let diff = expected.length ^ check.length;
      for (let i = 0; i < check.length; i++)
        diff |= check.charCodeAt(i) ^ expected.charCodeAt(i);
      if (!owner || diff) return fail("badLogin", 401);
      await q(
        "UPDATE auth_sessions SET kiosk_ref=NULL WHERE token_hash=? AND franchise_id=?",
        sessionHash,
        f,
      ).run();
      return answer({ ok: true });
    }
    if (path === "savePrefs") {
      await q(
        `INSERT INTO user_prefs(franchise_id,user_id,data) VALUES(?2,?3,json_object('reportPeriod',json(?1)))
 ON CONFLICT(franchise_id,user_id) DO UPDATE SET data=json_set(data,'$.reportPeriod',json(?1)),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
        JSON.stringify(b.reportPeriod),
        f,
        u.id,
      ).run();
      return answer({ ok: true });
    }
    if (path === "language") {
      await q(
        "UPDATE users SET preferred_locale=?," +
          touch +
          " WHERE franchise_id=? AND id=?",
        b.locale,
        f,
        u.id,
      ).run();
      return answer({ ok: true });
    }
    if (
      u.role !== "owner" ||
      (u.id !== install.owner_id && !u.developer) ||
      principal !== install.principal_hash
    )
      return fail();
    if (path === "developers")
      return answer(
        (
          await q(
            `SELECT u.id,u.name,u.email,u.status,x.created_at,(SELECT max(last_seen) FROM devices d WHERE d.franchise_id=u.franchise_id AND d.user_id=u.id) last_seen
 FROM developers x JOIN users u ON u.franchise_id=x.franchise_id AND u.id=x.user_id WHERE x.franchise_id=? ORDER BY x.created_at`,
            f,
          ).all()
        ).results,
      );
    if (path === "revokeDeveloper") {
      // Only the franchise owner removes developer access.
      if (u.id !== install.owner_id) return fail();
      const [result] = await db.batch([
        q(
          `UPDATE users SET status='disabled',version=version+1,updated_at=? WHERE franchise_id=? AND id=? AND status='active'
 AND id IN (SELECT user_id FROM developers WHERE franchise_id=?)`,
          iso,
          f,
          b.id,
          f,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action) SELECT ?,?,?,'users',?,'developer_removed' WHERE changes()=1",
          uuid(),
          f,
          u.id,
          b.id,
        ),
      ]);
      return result.meta.changes ? answer({ ok: true }) : fail("changed", 409);
    }
    if (path === "devInfo") {
      if (!u.developer) return fail();
      const migrations = await q(
        "SELECT name,applied_at FROM d1_migrations ORDER BY id",
      )
        .all()
        .catch(() => ({ results: [] }));
      const [counts, devices, open, payroll] = await db.batch([
        q(
          `SELECT (SELECT count(*) FROM products WHERE franchise_id=?1) products,
 (SELECT count(*) FROM categories WHERE franchise_id=?1) categories,
 (SELECT count(*) FROM users WHERE franchise_id=?1 AND role='staff' AND status='active') staff,
 (SELECT count(*) FROM purchases WHERE franchise_id=?1) purchases,
 (SELECT count(*) FROM daily_sessions WHERE franchise_id=?1) days,
 (SELECT count(*) FROM sales_bills WHERE franchise_id=?1) bills,
 (SELECT count(*) FROM audit_logs WHERE franchise_id=?1) audits,
 (SELECT count(*) FROM auth_sessions WHERE franchise_id=?1 AND expires>?2) sessions`,
          f,
          timestamp,
        ),
        q(
          `SELECT u.name,u.role,d.last_seen,d.offline_until,d.revoked_at FROM devices d JOIN users u ON u.franchise_id=d.franchise_id AND u.id=d.user_id
 WHERE d.franchise_id=? ORDER BY d.last_seen IS NULL,d.last_seen DESC LIMIT 30`,
          f,
        ),
        q(
          "SELECT d.business_date day,d.status,u.name FROM daily_sessions d JOIN staff_profiles s ON s.franchise_id=d.franchise_id AND s.id=d.staff_id JOIN users u ON u.franchise_id=s.franchise_id AND u.id=s.user_id WHERE d.franchise_id=? AND d.status<>'closed' ORDER BY d.business_date",
          f,
        ),
        q(
          `SELECT (SELECT max(period_end) FROM salary_transactions WHERE franchise_id=?1 AND kind='accrual' AND basis='monthly' AND voided=0) wages,
 (SELECT max(period_end) FROM incentive_awards WHERE franchise_id=?1 AND period='monthly' AND voided=0) incentives`,
          f,
        ),
      ]);
      return answer({
        now: iso,
        mode: env.KULFI_AUTH_MODE || "chatgpt",
        migrations: migrations.results,
        counts: counts.results[0],
        devices: devices.results,
        open: open.results,
        payroll: payroll.results[0],
      });
    }
    if (Object.hasOwn(reportSchemas, path))
      return await reportRequest({ path, b, f, q, db, answer, fail });
    if (Object.hasOwn(restockSchemas, path))
      return await restockRequest({ path, b, f, u, q, db, answer, fail, hash });
    if (Object.hasOwn(financeSchemas, path))
      return await financeRequest({ path, b, f, u, q, db, answer, fail, hash });
    if (Object.hasOwn(kioskSchemas, path))
      return await kioskRequest({ path, b, f, u, q, db, answer, fail });
    if (Object.hasOwn(payrollSchemas, path))
      return await payrollRequest({ path, b, f, u, q, db, answer, fail });
    if (Object.hasOwn(shopLossSchemas, path))
      return await shopLossRequest({
        path,
        b,
        f,
        u,
        q,
        db,
        answer,
        fail,
        hash,
      });
    if (Object.hasOwn(settlementSchemas, path))
      return await settlementRequest({
        path,
        b,
        f,
        u,
        q,
        db,
        answer,
        fail,
        hash,
      });
    if (Object.hasOwn(dailySchemas, path))
      return await dailyRequest({ path, b, f, u, q, db, answer, fail, hash });
    if (Object.hasOwn(stockSchemas, path))
      return await stockRequest({ path, b, f, u, q, db, answer, fail });
    if (Object.hasOwn(supplierSchemas, path))
      return await supplierRequest({ path, b, f, u, q, db, answer, fail });
    if (Object.hasOwn(catalogSchemas, path))
      return await catalogRequest({
        path,
        b,
        f,
        u,
        q,
        db,
        answer,
        fail,
        iso: new Date().toISOString(),
      });
    if (path === "team") {
      const [people, devices] = await db.batch([
        q(
          "SELECT u.id,u.name,u.mobile,u.status,u.version,p.salary_type,p.salary_paise,p.version AS salary_version,p.joining_date,p.offline_hours,i.enabled AS incentive_enabled,i.period AS incentive_period,i.slabs AS incentive_slabs,i.version AS incentive_version FROM users u JOIN staff_profiles p ON p.franchise_id=u.franchise_id AND p.user_id=u.id LEFT JOIN staff_incentives i ON i.franchise_id=p.franchise_id AND i.staff_id=p.id WHERE u.franchise_id=? AND u.role='staff' ORDER BY u.name",
          f,
        ),
        q(
          "SELECT d.id,d.user_id,u.name,d.last_seen,d.revoked_at,d.offline_until FROM devices d JOIN users u ON u.franchise_id=d.franchise_id AND u.id=d.user_id WHERE d.franchise_id=? ORDER BY d.last_seen DESC",
          f,
        ),
      ]);
      return answer({ people: people.results, devices: devices.results });
    }
    const audit = (entity, target, action, info) =>
      q(
        "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,?,?,?,?)",
        uuid(),
        f,
        u.id,
        entity,
        target,
        action,
        JSON.stringify(info),
      );
    if (path === "create") {
      const target = uuid();
      await db.batch([
        q(
          "INSERT INTO users(id,franchise_id,created_by,role,name,mobile,auth_ref,status) VALUES(?,?,?,'staff',?,?,?,'active')",
          target,
          f,
          u.id,
          b.name,
          b.mobile,
          await derive(env.KULFI_AUTH_PEPPER, b.pin),
        ),
        q(
          "INSERT INTO staff_profiles(id,franchise_id,created_by,user_id,salary_type,salary_paise,joining_date,offline_hours) VALUES(?,?,?,?,?,?,?,?)",
          uuid(),
          f,
          u.id,
          target,
          b.basis,
          b.paise,
          b.joined,
          b.hours,
        ),
        audit("users", target, "create_staff", { hours: b.hours }),
      ]);
      return answer({ ok: true });
    }
    if (path === "profile")
      return answer(
        await one(
          "SELECT name,version,coalesce(address,'') address,coalesce(contact,'') contact,coalesce(logo,'') logo FROM franchises WHERE id=?",
          f,
        ),
      );
    let write;
    if (path === "saveProfile")
      write = q(
        "UPDATE franchises SET name=?,address=?,contact=?,logo=?," +
          touch +
          " WHERE id=? AND version=?",
        b.name,
        b.address,
        b.contact,
        b.logo,
        f,
        b.version,
      );
    if (path === "lease")
      write = q(
        "UPDATE staff_profiles SET offline_hours=?," +
          touch +
          " WHERE franchise_id=? AND user_id=? AND version=?",
        b.hours,
        f,
        b.id,
        b.version,
      );
    if (path === "lossPresets") {
      const r = await one(
        "SELECT version,loss_presets,track_losses FROM franchises WHERE id=?",
        f,
      );
      return answer({
        version: r.version,
        items: JSON.parse(r.loss_presets || "[]"),
        track: !!r.track_losses,
      });
    }
    if (path === "setTrackLosses")
      write = q(
        "UPDATE franchises SET track_losses=?," +
          touch +
          " WHERE id=? AND version=?",
        Number(b.on),
        f,
        b.version,
      );
    if (path === "setLossPresets")
      write = q(
        "UPDATE franchises SET loss_presets=?," +
          touch +
          " WHERE id=? AND version=?",
        JSON.stringify(b.items),
        f,
        b.version,
      );
    if (path === "changePass" || path === "businessBackup") {
      const bucket = await hash("change|" + f + u.id);
      const limit = await one(
        "INSERT INTO auth_limits(bucket,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING attempts",
        bucket,
        timestamp + 900000,
        timestamp,
        timestamp,
      );
      if (limit.attempts > 5) return fail("locked", 429);
      const old = await one(
        "SELECT auth_ref FROM users WHERE franchise_id=? AND id=?",
        f,
        u.id,
      );
      if (
        (await derive(
          env.KULFI_AUTH_PEPPER,
          b.current,
          old.auth_ref.split(":")[1],
        )) !== old.auth_ref
      )
        return fail("badLogin", 401);
      if (path === "businessBackup") {
        const results = await db.batch(
          tables.map((k) =>
            q(
              "SELECT " +
                (k === "users"
                  ? "id,franchise_id,created_by,created_at,updated_at,version,role,name,mobile,email,NULL auth_ref,preferred_locale,status"
                  : k === "devices"
                    ? "id,franchise_id,created_by,created_at,updated_at,version,user_id,id device_key,NULL offline_until,last_seen,revoked_at"
                    : "*") +
                " FROM " +
                k +
                " WHERE " +
                (k === "franchises" ? "id" : "franchise_id") +
                "=?",
              f,
            ),
          ),
        );
        return answer({
          format: backupFormat,
          at: iso,
          franchise: f,
          tables: Object.fromEntries(
            tables.map((k, i) => [k, results[i].results]),
          ),
        });
      }
      write = q(
        "UPDATE users SET auth_ref=?," +
          touch +
          " WHERE franchise_id=? AND id=? AND auth_ref=?",
        await derive(env.KULFI_AUTH_PEPPER, b.password),
        f,
        u.id,
        old.auth_ref,
      );
    }
    if (path === "defaults")
      write = q(
        "UPDATE franchises SET default_locale=?," + touch + " WHERE id=?",
        b.locale,
        f,
      );
    if (path === "salary")
      write = q(
        "UPDATE staff_profiles SET salary_type=?,salary_paise=?," +
          touch +
          " WHERE franchise_id=? AND user_id=? AND version=?",
        b.basis,
        b.paise,
        f,
        b.id,
        b.version,
      );
    if (path === "status" || path === "reset")
      write = q(
        "UPDATE users SET " +
          (path === "reset" ? "auth_ref" : "status") +
          "=?," +
          touch +
          " WHERE franchise_id=? AND role='staff' AND id=? AND version=?",
        path === "reset"
          ? await derive(env.KULFI_AUTH_PEPPER, b.pin)
          : b.status,
        f,
        b.id,
        b.version,
      );
    if (path === "revoke")
      write = q(
        "UPDATE devices SET revoked_at=?,offline_until=NULL," +
          touch +
          " WHERE franchise_id=? AND id=? AND revoked_at IS NULL AND id<>?",
        iso,
        f,
        b.id,
        u.device,
      );
    if (!write) return fail();
    const log = q(
      "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1",
      uuid(),
      f,
      u.id,
      ["defaults", "saveProfile", "setLossPresets", "setTrackLosses"].includes(
        path,
      )
        ? "franchises"
        : path === "revoke"
          ? "devices"
          : "users",
      path === "changePass" ? u.id : b.id || f,
      path,
      JSON.stringify(
        ["reset", "changePass", "saveProfile"].includes(path) ? {} : b,
      ),
    );
    const [result] = await db.batch([write, log]);
    return result.meta.changes ? answer({ ok: true }) : fail("changed", 409);
  } catch (e) {
    if (e instanceof SyntaxError) return fail("invalid", 400);
    if (String(e).includes("UNIQUE constraint")) return fail("duplicate", 409);
    const category =
      e?.message === "authConfig" ||
      ["OperationError", "NotSupportedError"].includes(e?.name)
        ? "authConfig"
        : String(e).includes("D1_ERROR")
          ? "authStorage"
          : "service";
    console.error("Account service failed", category);
    return fail(category, 503);
  }
}
