// Developer admin: one-time setup form, the owner's "Developer access" list,
// and the developer-only tools page.
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input } from "../../../packages/ui";
import {
  email,
  messages,
  name,
  setup,
} from "../../../packages/shared/registration";
import { ask } from "./Ask";
import { api, type Account } from "./access";
import { Facts } from "./Records";
import { Loader } from "./Loader";

const errorKey = (e: unknown) =>
  e instanceof Error && e.message ? e.message : "failed";

export function DeveloperSetup() {
  const { t } = useTranslation();
  const token = new URLSearchParams(location.search).get("dev") || "";
  const [problem, setProblem] = useState("");
  const [busy, wait] = useState(false);
  const [done, finish] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    if (!name.safeParse(v.name).success) return setProblem(messages.name);
    if (!email.safeParse(v.email).success) return setProblem(messages.email);
    if (!setup.shape.password.safeParse(v.password).success)
      return setProblem(messages.password);
    if (v.password !== v.repeat) return setProblem(messages.repeat);
    wait(true);
    setProblem("");
    try {
      await api("developerSetup", {
        token,
        name: v.name.trim(),
        email: v.email.trim(),
        password: v.password,
      });
      finish(true);
    } catch (err) {
      setProblem(errorKey(err));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="accessCard devSetup">
      <div className="accessBody">
        <h1>{t("dev_setupTitle")}</h1>
        {done ? (
          <>
            <p role="status">{t("dev_setupDone")}</p>
            <a className="action" href="/">
              {t("signin")}
            </a>
          </>
        ) : (
          <form noValidate onSubmit={submit} className="entry">
            <p>{t("dev_setupHint")}</p>
            <label>
              {t("name")}
              <Input name="name" autoComplete="name" required maxLength={80} />
            </label>
            <label>
              {t("email")}
              <Input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              {t("password")}
              <Input
                name="password"
                type="password"
                aria-label={t("password")}
                autoComplete="new-password"
                required
              />
            </label>
            <label>
              {t("repeat")}
              <Input
                name="repeat"
                type="password"
                aria-label={t("repeat")}
                autoComplete="new-password"
                required
              />
            </label>
            {problem && <p role="alert">{t(problem)}</p>}
            <Button type="submit" disabled={busy}>
              {t("dev_setupButton")}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}

type Developer = {
  id: string;
  name: string;
  email: string;
  status: string;
  created_at: string;
  last_seen: string | null;
};
const when = (lng: string, iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(lng, {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

// Owner's view: who has developer access, with a way to remove it.
export function DeveloperAccess({ user }: { user: Account }) {
  const { t, i18n } = useTranslation();
  const [rows, set] = useState<Developer[]>();
  const [problem, setProblem] = useState("");
  const [tick, refresh] = useState(0);
  useEffect(() => {
    api<Developer[]>("developers")
      .then(set)
      .catch((e) => setProblem(errorKey(e)));
  }, [tick]);
  async function remove(d: Developer) {
    if (!(await ask(t("dev_removeConfirm", { name: d.name }), t("dev_remove"))))
      return;
    try {
      await api("revokeDeveloper", { id: d.id });
      refresh((n) => n + 1);
    } catch (e) {
      setProblem(errorKey(e));
    }
  }
  return (
    <section className="panel">
      <h2>{t("dev_access")}</h2>
      <p>{t("dev_accessHint")}</p>
      {problem && <p role="alert">{t(problem)}</p>}
      {!rows ? (
        <Loader />
      ) : !rows.length ? (
        <p>{t("dev_none")}</p>
      ) : (
        rows.map((d) => (
          <article key={d.id} className="devRow">
            <Facts
              items={[
                [t("name"), d.name],
                [t("email"), d.email],
                [t("dev_added"), when(i18n.language, d.created_at)],
                [t("dev_lastSeen"), when(i18n.language, d.last_seen)],
                [
                  t("fin_status"),
                  t(d.status === "active" ? "active" : "dev_removed"),
                ],
              ]}
            />
            {!user.developer && d.status === "active" && (
              <Button onClick={() => void remove(d)}>{t("dev_remove")}</Button>
            )}
          </article>
        ))
      )}
    </section>
  );
}

type Info = {
  now: string;
  mode: string;
  migrations: { name: string; applied_at: string }[];
  counts: Record<string, number>;
  devices: {
    name: string;
    role: string;
    last_seen: string | null;
    offline_until: string | null;
    revoked_at: string | null;
  }[];
  open: { day: string; status: string; name: string }[];
  payroll: { wages: string | null; incentives: string | null };
};

// Developer-only page: health of the install and maintenance actions.
export function DeveloperTools() {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const [info, set] = useState<Info>();
  const [problem, setProblem] = useState("");
  const [tick, refresh] = useState(0);
  const [month, setMonth] = useState("");
  const [result, setResult] = useState("");
  useEffect(() => {
    api<Info>("devInfo")
      .then(set)
      .catch((e) => setProblem(errorKey(e)));
  }, [tick]);
  async function runPayroll() {
    setResult("");
    try {
      const r = await api<{
        month?: string;
        wages: number;
        incentives: number;
      }>("payrollRun", month ? { month } : {});
      setResult(
        t("dev_payrollDone", {
          month: r.month ?? "—",
          wages: r.wages,
          incentives: r.incentives,
        }),
      );
      refresh((n) => n + 1);
    } catch (e) {
      setResult(t(errorKey(e)));
    }
  }
  async function reloadApp() {
    for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? [])
      await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
    location.reload();
  }
  if (problem) return <p role="alert">{t(problem)}</p>;
  if (!info) return <Loader />;
  const last = info.migrations.at(-1);
  return (
    <div className="devTools">
      <section className="panel">
        <h2>{t("dev_health")}</h2>
        <Facts
          items={[
            [t("dev_serverTime"), when(lng, info.now)],
            [t("dev_mode"), info.mode],
            [
              t("dev_migrations"),
              last ? info.migrations.length + " · " + last.name : "—",
            ],
            ...Object.entries(info.counts).map(([k, v]): [string, number] => [
              t("dev_count_" + k),
              v,
            ]),
          ]}
        />
        <div className="bar">
          <Button onClick={() => refresh((n) => n + 1)}>
            {t("dev_refresh")}
          </Button>
          <Button onClick={() => void reloadApp()}>{t("dev_reload")}</Button>
        </div>
      </section>
      <section className="panel">
        <h2>{t("dev_payroll")}</h2>
        <Facts
          items={[
            [t("dev_lastWages"), info.payroll.wages ?? "—"],
            [t("dev_lastIncentives"), info.payroll.incentives ?? "—"],
          ]}
        />
        <p>{t("dev_payrollHint")}</p>
        <div className="bar">
          <label>
            {t("dev_month")}
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <Button onClick={() => void runPayroll()}>
            {t("dev_runPayroll")}
          </Button>
        </div>
        {result && <p role="status">{result}</p>}
      </section>
      <section className="panel">
        <h2>{t("dev_openDays")}</h2>
        {!info.open.length ? (
          <p>{t("dev_noneOpen")}</p>
        ) : (
          <ul className="devList">
            {info.open.map((d) => (
              <li key={d.day + d.name}>
                {d.day} · {d.name} · {t("day_" + d.status)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel">
        <h2>{t("devices")}</h2>
        <ul className="devList">
          {info.devices.map((d, i) => (
            <li key={i}>
              <strong>{d.name}</strong> ·{" "}
              {t(d.role === "owner" ? "owner" : "shortStaff")} ·{" "}
              {t("dev_lastSeen")} {when(lng, d.last_seen)}
              {d.revoked_at ? " · " + t("dev_revoked") : ""}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>{t("dev_migrations")}</h2>
        <ul className="devList">
          {info.migrations.map((m) => (
            <li key={m.name}>
              {m.name} · {when(lng, m.applied_at)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
