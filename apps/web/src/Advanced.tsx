import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { api } from "./access";
import { pack, unpack, type Snapshot } from "../../../packages/shared/archive";
import { reasons, type Reason } from "../../../packages/shared/settlement";
type Preset = { label: string; reason: Reason };
type List = { version: number; items: Preset[]; track?: boolean };
export function useReasons() {
  const [list, set] = useState<List>(),
    [msg, show] = useState("");
  useEffect(() => {
    api<List>("lossPresets")
      .then(set)
      .catch((e) => show(e.message));
  }, []);
  return { list, set, msg, show };
}
// Shop-wide switch: show the Usable and Lost columns on sales days or not.
export function LossTracking() {
  const { t } = useTranslation(),
    { list, set, msg, show } = useReasons();
  const [busy, wait] = useState(false);
  async function save(on: boolean) {
    if (!list || busy) return;
    wait(true);
    show("");
    try {
      await api("setTrackLosses", { on, version: list.version });
      set({ ...list, track: on, version: list.version + 1 });
      show("updated");
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel catalog">
      <h2>{t("lossTracking")}</h2>
      {list && (
        <label className="toggle">
          <input
            type="checkbox"
            name="trackLosses"
            checked={!!list.track}
            disabled={busy}
            onChange={(e) => void save(e.target.checked)}
          />
          {t("lossTrackingOn")}
        </label>
      )}
      <p className="muted">{t("lossTrackingHint")}</p>
      <p role="status">{msg && t(msg)}</p>
    </section>
  );
}
export function Presets() {
  const { t } = useTranslation(),
    { list, set, msg, show } = useReasons();
  const [busy, wait] = useState(false);
  async function save(items: Preset[]) {
    if (!list || busy) return;
    wait(true);
    try {
      await api("setLossPresets", { items, version: list.version });
      set({ ...list, items, version: list.version + 1 });
      show("updated");
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel">
      <h2>{t("lossPresets")}</h2>
      {list && (
        <>
          <form
            className="entry"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget),
                label = String(d.get("label")).trim();
              if (!label || list.items.some((x) => x.label === label))
                return show("invalid");
              void save([
                ...list.items,
                { label, reason: d.get("reason") as Reason },
              ]);
              e.currentTarget.reset();
            }}
          >
            <label>
              {t("lossReason")}
              <input className="field" required maxLength={80} name="label" />
            </label>
            <label>
              {t("rep_type")}
              <select className="field" name="reason">
                {reasons.map((r) => (
                  <option key={r} value={r}>
                    {t("loss_" + r)}
                  </option>
                ))}
              </select>
            </label>
            <button className="action" disabled={busy}>
              {t("save")}
            </button>
          </form>
          {list.items.map((item, i) => (
            <div className="prefRow" key={item.label}>
              <label>
                {item.label} · {t("loss_" + item.reason)}
              </label>
              <button
                style={{ width: "auto", padding: "0 10px" }}
                disabled={busy}
                onClick={() => save(list.items.filter((_, j) => i !== j))}
              >
                {t("remove")}
              </button>
            </div>
          ))}
        </>
      )}
      <p role="status">{msg && t(msg)}</p>
    </section>
  );
}
export function Backup({ scope }: { scope: string }) {
  const { t, i18n } = useTranslation(),
    key = "export:" + scope;
  const [msg, show] = useState(""),
    [busy, wait] = useState(false),
    [verify, mode] = useState(false),
    [last, set] = useState(() => localStorage.getItem(key));
  return (
    <form
      className="panel entry"
      key={String(verify)}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          d = new FormData(form),
          pass = String(d.get("pass"));
        wait(true);
        show("");
        try {
          if (verify) {
            const data = await unpack(d.get("file") as File, pass, scope);
            show(
              t("verifiedFile") +
                " · " +
                new Date(data.at).toLocaleString(i18n.language),
            );
          } else {
            if (
              pass !== d.get("repeat") ||
              pass === d.get("current") ||
              pass.trim().length < 16
            )
              throw Error();
            const snapshot = await api<Snapshot>("businessBackup", {
              current: d.get("current"),
            });
            const blob = await pack(snapshot, pass);
            await unpack(blob, pass, scope);
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "Kulfi-" + snapshot.at.slice(0, 10) + ".kulfi";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 60000);
            set(snapshot.at);
            localStorage.setItem(key, snapshot.at);
          }
          form.reset();
        } catch (e) {
          show(
            t(
              ["badLogin", "locked", "offline", "service"].includes(
                (e as Error).message,
              )
                ? (e as Error).message
                : "invalid",
            ),
          );
        } finally {
          wait(false);
        }
      }}
    >
      <h2>{t("backup")}</h2>
      <p>{t("backupNote")}</p>
      <p>
        {t("lastExport")} ·{" "}
        {last ? new Date(last).toLocaleString(i18n.language) : t("never")}
      </p>
      {verify ? (
        <label>
          {t("verifyFile")}
          <input
            className="field"
            type="file"
            name="file"
            accept=".kulfi"
            required
          />
        </label>
      ) : (
        <label>
          {t("password")}
          <input
            type="password"
            className="field"
            name="current"
            required
            autoComplete="current-password"
          />
        </label>
      )}
      <label>
        {t("backupPass")}
        <input
          type="password"
          className="field"
          name="pass"
          required
          minLength={16}
          autoComplete="new-password"
        />
      </label>
      {!verify && (
        <label>
          {t("repeat")}
          <input
            type="password"
            className="field"
            name="repeat"
            required
            autoComplete="new-password"
          />
        </label>
      )}
      <button disabled={busy} className="action">
        {t(verify ? "verifyFile" : "exportData")}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          mode(!verify);
          show("");
        }}
      >
        {t(verify ? "exportData" : "verifyFile")}
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
export function About() {
  const { t, i18n } = useTranslation(),
    [size, set] = useState<number>();
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((s) => set(s.usage))
      .catch(() => {});
  }, []);
  return (
    <article className="panel">
      <h2>{t("brand")} · v26</h2>
      <p>Cloudflare D1 · INR · Asia/Kolkata</p>
      <p>
        {t("storageUsed")} ·{" "}
        {size === undefined
          ? "—"
          : (size / 1048576).toLocaleString(i18n.language, {
              maximumFractionDigits: 2,
            }) + " MiB"}
      </p>
      <a className="back" href="#owner/sync">
        {t("sync")}
      </a>
    </article>
  );
}
