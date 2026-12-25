import { ask } from "./Ask";
import { StaffMonth } from "./StaffCharts";
import { IncentiveSettings } from "./Incentive";
import { Grid, pages } from "./Workspace";

import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { RecordLink, Facts } from "./Records";
import {
  setup as setupSchema,
  messages,
} from "../../../packages/shared/registration";
import {
  useCallback,
  useEffect,
  useState,
  useRef,
  type KeyboardEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import {
  Languages,
  LockKeyhole,
  UserRound,
  Store,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Smartphone,
  Plus,
  CloudOff,
} from "lucide-react";
import {
  plainAmount,
  type Locale,
  languages,
  salaryLabel,
} from "../../../packages/shared/index";
import { Input, Select, Button, Panel } from "../../../packages/ui";
import { db } from "./offline";
import {
  api,
  enroll,
  clearVault,
  hasVault,
  unlock,
  type Account,
} from "./access";
const errorKey = (err: unknown) =>
  err instanceof Error && i18n.exists(err.message) ? err.message : "service";
const selectedKey = (u: Account) => "chosen:" + u.franchise + ":" + u.id;
const localeKey = (u: Account) => "locale:" + u.franchise + ":" + u.id;
export function Language({
  onSelect,
  value = i18n.language,
  label = "language",
}: {
  onSelect: (locale: Locale) => void;
  value?: string;
  label?: string;
}) {
  const { t } = useTranslation();
  return (
    <label className="picker">
      <Languages size={18} />
      <Select
        aria-label={t(label)}
        value={value}
        onChange={(e) => onSelect(e.target.value as Locale)}
      >
        {Object.entries(languages).map(([key, name]) => (
          <option key={key} lang={key} value={key}>
            {name}
          </option>
        ))}
      </Select>
    </label>
  );
}
// Keep Safari's text-only tab preference from skipping form actions.
// Leave date segments, native pickers and both form boundaries to the browser.
function entryKey(event: KeyboardEvent<HTMLFormElement>) {
  if (
    event.key !== "Tab" ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.nativeEvent.isComposing
  )
    return;
  const current = event.target;
  if (
    !(
      current instanceof HTMLButtonElement ||
      current instanceof HTMLInputElement
    ) ||
    current.type === "date"
  )
    return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "input:enabled, button:enabled, select:enabled",
    ),
  ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
  const index = controls.indexOf(current);
  if (index < 0) return;
  const next = controls[index + (event.shiftKey ? -1 : 1)];
  if (!next || next.matches("input[type=date]")) return;
  next.focus();
  if (document.activeElement === next) event.preventDefault();
}

function focusEntry(form: HTMLFormElement | null) {
  if (
    form &&
    (document.activeElement === document.body ||
      document.activeElement?.closest(".switch"))
  )
    form.querySelector<HTMLElement>("input,select")?.focus();
}

function Field({
  name,
  label = name,
  problem,
  type = "text",
  value,
  secret = false,
  mode,
}: {
  name: string;
  label?: string;
  problem?: string;
  type?: string;
  value?: string;
  secret?: boolean;
  mode?: "numeric" | "decimal" | "email" | "tel";
}) {
  const { t } = useTranslation();
  const [visible, show] = useState(false);
  return (
    <div className="authField">
      <label htmlFor={name}>{t(label)}</label>
      <div>
        <Input
          id={name}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? name + "-error" : undefined}
          autoCapitalize={
            mode === "email" || name === "login" ? "none" : undefined
          }
          spellCheck={name === "login" || mode === "email" ? false : undefined}
          type={secret && !visible ? "password" : type}
          name={name}
          inputMode={mode}
          className={mode === "decimal" ? "rupee" : undefined}
          placeholder={mode === "decimal" ? "0" : undefined}
          autoComplete={
            secret
              ? name === "secret"
                ? "current-password"
                : "new-password"
              : name === "login"
                ? "username"
                : name === "email"
                  ? "email"
                  : name === "mobile"
                    ? "tel"
                    : name === "business"
                      ? "organization"
                      : name === "name"
                        ? "name"
                        : "off"
          }
          required
          defaultValue={value}
          maxLength={mode === "numeric" ? 6 : 512}
        />
        {secret && (
          <button
            type="button"
            aria-label={t(visible ? "hide" : "show")}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
      {problem && (
        <small id={name + "-error"} role="alert">
          {t(problem)}
        </small>
      )}
    </div>
  );
}
function data(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
type State = { user?: Account; setup?: boolean };
type AuthProps = {
  user: Account;
  language: ReactNode;
  exit: ReactNode;
  offline: boolean;
};
export function Gate({
  children,
}: {
  children: (props: AuthProps) => ReactNode;
}) {
  const { t } = useTranslation();
  const [user, set] = useState<Account>(),
    [setup, provision] = useState(false),
    [worker, choose] = useState(false),
    [offline, network] = useState(false),
    [local, available] = useState(false),
    [busy, wait] = useState(false),
    [loading, start] = useState(true),
    [err, error] = useState(""),
    [lock, locked] = useState(false);
  const verifiedAt = useRef(0);
  const scopeOf = (u: Account) => [u.franchise, u.id, u.device].join(":");
  const [issues, mark] = useState<Record<string, string>>({});
  function notify(fields: Record<string, string>) {
    mark(fields);
    requestAnimationFrame(() =>
      document.getElementById(Object.keys(fields)[0])?.focus(),
    );
  }
  const renderLocale = async (locale: Locale) => {
    await i18n.changeLanguage(locale);
    document.documentElement.lang = locale;
    await db.preferences
      .put({ key: "locale", value: locale })
      .catch(() => error("failed"));
  };
  async function enter(u: Account, disconnected = false) {
    await db.activate(scopeOf(u));
    if (!disconnected) verifiedAt.current = Date.now();
    void navigator.storage?.persist?.().catch(() => false);
    const pending = await db.preferences.get(localeKey(u));
    const chosen = disconnected
      ? await db.preferences.get(selectedKey(u))
      : undefined;
    await renderLocale(((pending || chosen)?.value as Locale) || u.locale);
    if (pending && !disconnected) {
      try {
        await api("language", { locale: pending.value });
        await db.preferences.delete(localeKey(u));
      } catch (e) {
        if (errorKey(e) !== "offline") throw e;
      }
    }
    await db.preferences.delete("locked");
    set(u);
    locked(false);
    network(disconnected);
    error("");
  }
  const refresh = useCallback(async () => {
    try {
      const state = await api<State>("session");
      if (!state.user && !state.setup) throw Error("expired");
      network(false);
      if (state.user) verifiedAt.current = Date.now();
      provision(!!state.setup);
      if (state.user && !lock && !(await db.preferences.get("locked"))) {
        if (
          user &&
          (user.id !== state.user.id || user.device !== state.user.device)
        ) {
          set(undefined);
          locked(true);
          return;
        }
        if (!user || offline) await enter(state.user);
      } else if (!state.user) {
        set(undefined);
        await clearVault();
      }
    } catch (e) {
      const key = errorKey(e);
      if (key === "offline") {
        network(true);
        provision(false);
        const ok = await hasVault().catch(() => false);
        available(ok);
        const staffLease =
          user?.role === "staff" &&
          ok &&
          Date.parse(user.until || "") > Date.now();
        // An already authenticated owner may edit provisional drafts briefly in this tab.
        const ownerLease =
          user?.role === "owner" &&
          verifiedAt.current > 0 &&
          Date.now() - verifiedAt.current < 15 * 60000;
        if (!staffLease && !ownerLease) set(undefined);
      } else {
        if (user) await db.clearSessionCache(scopeOf(user)).catch(() => {});
        set(undefined);
        network(false);
        provision(false);
        if (key === "expired" || key === "denied") {
          await clearVault().catch(() => {});
          available(false);
        }
        error(key === "expired" && !user ? "" : key);
      }
    } finally {
      start(false);
    }
  }, [lock, user, offline]);
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    if (!user) return;
    const scope = scopeOf(user);
    return () => db.deactivate(scope);
  }, [user?.id, user?.device, user?.franchise]);
  useEffect(() => {
    const invalid = () => void refresh();
    window.addEventListener("kulfi-auth-invalid", invalid);
    return () => window.removeEventListener("kulfi-auth-invalid", invalid);
  }, [refresh]);
  useEffect(() => {
    const check = () => {
      if (!busy) void refresh();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") check();
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [refresh, busy]);
  useEffect(() => {
    if (!user)
      document.title = t(setup ? "setup" : "signin") + " · " + t("brand");
  }, [user, setup, t]);
  const change = async (locale: Locale) => {
    await renderLocale(locale);
    if (user) {
      const key = localeKey(user);
      await db.preferences.put({ key: selectedKey(user), value: locale });
      await db.preferences.put({ key, value: locale });
      try {
        if (!offline) {
          await api("language", { locale });
          await db.preferences.delete(key);
        }
      } catch (e) {
        if (errorKey(e) !== "offline") void refresh();
      }
    }
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    const b = data(e);
    wait(true);
    error("");
    try {
      if (offline) {
        if (navigator.onLine) {
          try {
            await api("session");
            await refresh();
            return;
          } catch (e) {
            if (errorKey(e) !== "offline") {
              await refresh();
              return;
            }
          }
        }
        await enter(await unlock(b.secret), true);
        return;
      }
      if (setup) {
        const result = setupSchema.safeParse({ ...b, locale: i18n.language });
        const problems: Record<string, string> = {};
        if (!result.success)
          for (const issue of result.error.issues) {
            const field = String(issue.path[0]) as keyof typeof messages;
            problems[field] = messages[field];
          }
        if (!b.repeat || b.password !== b.repeat)
          problems.repeat = messages.repeat;
        if (!result.success || Object.keys(problems).length) {
          notify(problems);
          return;
        }
        mark({});
        await api("setup", result.data);
        b.email = result.data.email;
        provision(false);
        choose(false);
      }
      const secret = b.secret || b.password;
      const { user: u } = await api<{ user: Account }>("login", {
        role: worker && !setup ? "staff" : "owner",
        login: b.login || b.email,
        secret,
      });
      const enrolled = await enroll(u, secret)
        .then(() => true)
        .catch(() => false);
      location.hash = u.role;
      await enter(u);
      if (!enrolled) error("failed");
    } catch (e) {
      const field = Object.keys(messages).find(
        (k) => messages[k as keyof typeof messages] === errorKey(e),
      );
      if (setup && field) notify({ [field]: errorKey(e) });
      else error(errorKey(e));
      if (errorKey(e) === "offline") await refresh();
    } finally {
      wait(false);
    }
  }
  async function leave() {
    if (
      user &&
      (await db.hasWork(scopeOf(user))) &&
      !(await ask(t("syncLeaveWarning"), t("logout")))
    )
      return;
    if (offline) {
      if (user) db.deactivate(scopeOf(user));
      await db.preferences.put({ key: "locked", value: "1" });
      set(undefined);
      locked(true);
      return;
    }
    try {
      await api("logout");
      if (user) await db.clearSessionCache(scopeOf(user));
      await clearVault();
      available(false);
      set(undefined);
      location.hash = "";
      error("");
    } catch (e) {
      error(errorKey(e));
      await refresh();
    }
  }
  const language = <Language onSelect={change} />;
  useEffect(() => {
    if (loading) return;
    const splash = document.getElementById("splash");
    if (!splash) return;
    const image = splash.querySelector("img")!;
    let timer: number;
    const showFrame = () => {
      clearTimeout(timer);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      timer = window.setTimeout(() => splash.remove(), reduced ? 0 : 1450);
    };
    if (image.complete) showFrame();
    else {
      image.addEventListener("load", showFrame);
      timer = window.setTimeout(() => splash.remove(), 4000);
    }
    return () => {
      clearTimeout(timer);
      image.removeEventListener("load", showFrame);
    };
  }, [loading]);
  if (loading) return null;
  if (user)
    return (
      <>
        {err && <p role="alert">{t(err)}</p>}
        {children({
          user,
          language,
          offline,
          exit: (
            <button className="signout" onClick={leave}>
              <LogOut size={17} />
              {t(offline ? "lock" : "logout")}
            </button>
          ),
        })}
      </>
    );
  const title = offline ? "unlock" : setup ? "setup" : "signin";
  return (
    <div className="access">
      <div className="accessBar">
        <div className="brand">
          <img src={busy ? "/melting-v2.gif" : "/mark.svg"} alt="" />
          <div>
            {t("brand")}
            <small>{t("sub")}</small>
          </div>
        </div>
        {language}
      </div>
      <main className={setup ? "accessCard onboarding" : "accessCard"}>
        <div className="art">
          <img src="/cart.svg" alt="" />
        </div>
        <div className="accessBody">
          <h1>{t(title)}</h1>
          {!loading && (
            <>
              <p>
                {t(
                  offline
                    ? local
                      ? "localHint"
                      : "needOnline"
                    : setup
                      ? "setupHint"
                      : "signHint",
                )}
              </p>
              {!setup && !offline && (
                <div className="switch">
                  {[false, true].map((x) => (
                    <button
                      key={String(x)}
                      aria-pressed={worker === x}
                      onClick={() => {
                        choose(x);
                        error("");
                      }}
                    >
                      {x ? <UserRound size={18} /> : <Store size={18} />}
                      {t(x ? "shortStaff" : "owner")}
                    </button>
                  ))}
                </div>
              )}
              {(!offline || local) && (
                <form
                  noValidate
                  key={title + worker}
                  ref={focusEntry}
                  onKeyDown={entryKey}
                  onSubmit={submit}
                  onInput={(event) => {
                    const name = (event.target as HTMLInputElement).name;
                    if (issues[name])
                      mark((prev) => {
                        const next = { ...prev };
                        delete next[name];
                        return next;
                      });
                  }}
                  className="entry"
                >
                  {setup ? (
                    <>
                      <Field problem={issues.business} name="business" />
                      <Field problem={issues.name} name="name" />
                      <Field problem={issues.mobile} name="mobile" mode="tel" />
                      <Field problem={issues.email} name="email" mode="email" />
                      <Field
                        problem={issues.password}
                        name="password"
                        label="newPassword"
                        secret
                      />
                      <Field problem={issues.repeat} name="repeat" secret />
                    </>
                  ) : (
                    <>
                      {!offline && (
                        <Field
                          name="login"
                          label={worker ? "mobile" : "login"}
                          mode={worker ? "tel" : undefined}
                        />
                      )}
                      <Field
                        name="secret"
                        label={worker || offline ? "pin" : "password"}
                        secret
                        mode={worker || offline ? "numeric" : undefined}
                      />
                    </>
                  )}
                  <Button disabled={busy}>
                    <LockKeyhole size={17} />
                    {busy ? <Loader small /> : t(setup ? "createOwner" : title)}
                  </Button>
                </form>
              )}
              {offline && (
                <Button onClick={refresh}>
                  <CloudOff size={16} />
                  {t("check")}
                </Button>
              )}
            </>
          )}
          {err && <p role="alert">{t(err)}</p>}
        </div>
      </main>
    </div>
  );
}
type Person = {
  id: string;
  name: string;
  mobile: string;
  status: string;
  version: number;
  salary_type: string;
  salary_paise: number;
  salary_version: number;
  joining_date: string;
  offline_hours: number;
  incentive_enabled?: number | null;
  incentive_period?: "daily" | "monthly" | null;
  incentive_slabs?: string | null;
  incentive_version?: number | null;
};
type Device = {
  id: string;
  user_id: string;
  name: string;
  last_seen: string;
  revoked_at: string | null;
};
type Team = { people: Person[]; devices: Device[] };
export function Manage({
  record,
  user,
  settings = false,
  configure = false,
}: {
  user: Account;
  settings?: boolean;
  configure?: boolean;
  record: string;
}) {
  const { t } = useTranslation();
  const [team, set] = useState<Team>(),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [form, edit] = useState(""),
    [person, select] = useState<Person>(),
    [locale, change] = useState(user.defaultLocale!),
    [success, done] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const origin = useRef("");
  useEffect(() => {
    const target = form ? "form input, form select" : origin.current;
    if (target)
      (
        (target === ".action"
          ? area.current
              ?.closest("main")
              ?.querySelector<HTMLElement>(".pageActions .action")
          : area.current?.querySelector<HTMLElement>(target)) ??
        area.current?.querySelector<HTMLElement>(".back, .action")
      )?.focus();
    if (!form) origin.current = "";
  }, [form]);
  async function load() {
    set(await api<Team>("team"));
  }
  useEffect(() => {
    load().catch((e) => error(errorKey(e)));
  }, []);
  function open(mode: string, p?: Person) {
    if (mode) origin.current = p ? '[data-action="' + mode + '"]' : ".action";
    select(p);
    edit(mode);
    error("");
    done(false);
  }
  async function save(action: string, params: object) {
    wait(true);
    error("");
    done(false);
    try {
      await api(action, params);
      if (action === "defaults") user.defaultLocale = locale;
      await load();
      open("");
      done(true);
    } catch (e) {
      error(errorKey(e));
    } finally {
      wait(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    const b = data(e);
    if (form === "lease")
      return save("lease", {
        id: person!.id,
        version: person!.salary_version,
        hours: Number(b.hours),
      });
    if (form === "reset")
      return save("reset", {
        id: person!.id,
        version: person!.version,
        pin: b.pin,
      });
    if (form === "status")
      return save(form, {
        id: person!.id,
        version: person!.version,
        status: person!.status === "active" ? "disabled" : "active",
      });
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(b.amount)) return error("invalid");
    const [rupees, part = ""] = b.amount.split(".");
    const pay = {
      basis: b.basis,
      paise: Number(rupees) * 100 + Number(part.padEnd(2, "0")),
    };
    if (form === "salary")
      return save(form, {
        ...pay,
        id: person!.id,
        version: person!.salary_version,
      });
    return save("create", {
      ...pay,
      name: b.name,
      mobile: b.mobile,
      pin: b.pin,
      joined: b.joined,
      hours: Number(b.hours),
    });
  }
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const [memberId, deviceId] = settings
    ? [
        "",
        record === "default" || record === "devices"
          ? ""
          : record.replace(/^devices\//, ""),
      ]
    : [record, ""];
  const member = team?.people.find((p) => p.id === memberId);
  const devices = (team?.devices || []).filter(
    (d) => !deviceId || d.id === deviceId,
  );
  return (
    <div className="manage" ref={area}>
      {deviceId ? null : !settings && memberId && !form ? (
        member ? (
          <Panel title={member.name}>
            <Facts
              items={[
                [t("name"), member.name],
                [t("mobile"), member.mobile],
                [t("staffStatus"), t(member.status)],
                [
                  t("joined"),
                  new Date(
                    member.joining_date + "T00:00:00+05:30",
                  ).toLocaleDateString(i18n.language, {
                    dateStyle: "medium",
                    timeZone: "Asia/Kolkata",
                  }),
                ],
                [
                  t(member.salary_type === "daily" ? "perDay" : "perMonth"),
                  salaryLabel(i18n.language, member.salary_paise),
                ],
                [
                  t("lease"),
                  member.offline_hours
                    ? t("hours", { count: member.offline_hours })
                    : t("onlineOnly"),
                ],
              ]}
            />
            <IncentiveSettings
              key={"inc" + member.id + member.incentive_version}
              staffUser={member.id}
              current={
                member.incentive_version
                  ? {
                      enabled: !!member.incentive_enabled,
                      period: member.incentive_period || "daily",
                      slabs: JSON.parse(member.incentive_slabs || "[]"),
                      version: member.incentive_version,
                    }
                  : null
              }
              onSaved={() => void load()}
            />
            <StaffRecords key={member.id} id={member.id} />
            <details className="wsRelated">
              <summary>
                {t("devices")} ·{" "}
                {devices.filter((d) => d.user_id === member.id).length}
              </summary>
              {devices
                .filter((d) => d.user_id === member.id)
                .map((d) => (
                  <RecordLink key={d.id} to={"settings/devices/" + d.id}>
                    {d.name} ·{" "}
                    {new Date(d.last_seen).toLocaleString(i18n.language)} ·{" "}
                    {t(d.revoked_at ? "revoked" : "active")}
                  </RecordLink>
                ))}
            </details>
            {configure && (
              <div className="choices">
                {["salary", "lease", "reset", "status"].map((m) => (
                  <button
                    key={m}
                    data-action={m}
                    onClick={() => open(m, member)}
                  >
                    {t(
                      m === "status"
                        ? member.status === "active"
                          ? "disable"
                          : "enable"
                        : m,
                    )}
                  </button>
                ))}
              </div>
            )}
          </Panel>
        ) : (
          <p>{team ? t("noEntries") : <Loader />}</p>
        )
      ) : settings ? (
        record === "devices" ? null : (
          <Panel title={t("defaultLanguage")}>
            <Language
              label="defaultLanguage"
              value={locale}
              onSelect={change}
            />
            <Button
              disabled={busy}
              onClick={() => save("defaults", { locale })}
            >
              {t("save")}
            </Button>
          </Panel>
        )
      ) : !form ? (
        <Panel title={t("staff")}>
          {configure && (
            <PageActions>
              <Button onClick={() => open("create")}>
                <Plus size={18} />
                {t("create")}
              </Button>
            </PageActions>
          )}
          {team && !team.people.length && <p>{t("noStaff")}</p>}
          {!!team?.people.length && <StaffMonth />}
          {team?.people.length ? (
            <Grid
              className="person"
              name="staff"
              headers={[
                t("name"),
                t("mobile"),
                t("staffStatus"),
                t("joined"),
                t("salary"),
                t("lease"),
              ]}
              status={2}
              rows={team.people.map((p) => ({
                id: p.id,
                to: (configure ? "settings/staff/" : "staff/") + p.id,
                tone: p.status === "active" ? "good" : "",
                cells: [
                  p.name,
                  p.mobile,
                  t(p.status),
                  p.joining_date,
                  salaryLabel(i18n.language, p.salary_paise) +
                    " · " +
                    t(p.salary_type === "daily" ? "perDay" : "perMonth"),
                  p.offline_hours
                    ? t("hours", { count: p.offline_hours })
                    : t("onlineOnly"),
                ],
              }))}
            />
          ) : null}
        </Panel>
      ) : (
        <>
          <button className="back" onClick={() => open("")}>
            {t(member ? "back" : "staff")}
          </button>
          {form !== "devices" && (
            <Panel title={person?.name || t("create")}>
              <form
                className="entry"
                onKeyDown={entryKey}
                noValidate
                onSubmit={submit}
              >
                {form === "create" && (
                  <>
                    <Field name="name" />
                    <Field name="mobile" mode="tel" />
                    <Field name="joined" type="date" value={day} />
                    <label>
                      {t("lease")}
                      <Select name="hours" defaultValue="0">
                        {[0, 8, 12, 24].map((n) => (
                          <option key={n} value={n}>
                            {n ? t("hours", { count: n }) : t("onlineOnly")}
                          </option>
                        ))}
                      </Select>
                    </label>
                  </>
                )}
                {form === "lease" && (
                  <label>
                    {t("lease")}
                    <Select name="hours" defaultValue={person?.offline_hours}>
                      {[0, 8, 12, 24].map((n) => (
                        <option key={n} value={n}>
                          {n ? t("hours", { count: n }) : t("onlineOnly")}
                        </option>
                      ))}
                    </Select>
                    <small>{t("leaseHint")}</small>
                  </label>
                )}
                {(form === "reset" || form === "create") && (
                  <Field name="pin" secret mode="numeric" />
                )}
                {["salary", "create"].includes(form) && (
                  <>
                    <label>
                      {t("salary")}
                      <Select name="basis" defaultValue={person?.salary_type}>
                        <option value="daily">{t("perDay")}</option>
                        <option value="monthly">{t("perMonth")}</option>
                      </Select>
                    </label>
                    <Field
                      name="amount"
                      mode="decimal"
                      value={
                        person ? plainAmount(person.salary_paise) : undefined
                      }
                    />
                  </>
                )}
                {form === "status" && (
                  <p>
                    {t(person?.status === "active" ? "disableHint" : "enable")}
                  </p>
                )}
                <Button disabled={busy}>
                  {t(
                    form === "status"
                      ? person?.status === "active"
                        ? "disable"
                        : "enable"
                      : form === "reset"
                        ? "reset"
                        : "save",
                  )}
                </Button>
              </form>
            </Panel>
          )}
        </>
      )}
      {settings && record !== "default" && (
        <Panel title={t("devices")}>
          {team && !devices.length && <p>{t("noDevices")}</p>}
          {devices.map((d) =>
            !deviceId ? (
              <RecordLink key={d.id} to={"settings/devices/" + d.id}>
                <strong>
                  <Smartphone size={17} /> {d.name} · {d.id.slice(-6)}
                </strong>
                <small>
                  {team?.people.find((x) => x.id === d.user_id)?.name ||
                    t("owner")}{" "}
                  ·{" "}
                  {t(
                    d.revoked_at
                      ? "revoked"
                      : d.id === user.device
                        ? "thisDevice"
                        : "active",
                  )}
                </small>
              </RecordLink>
            ) : (
              <div className="person" key={d.id}>
                <strong>
                  <Smartphone size={17} /> {d.name} · {d.id.slice(-6)}
                </strong>
                <p>
                  {new Date(d.last_seen).toLocaleString(i18n.language, {
                    timeZone: "Asia/Kolkata",
                  })}
                </p>
                {d.revoked_at ? (
                  <p>{t("revoked")}</p>
                ) : d.id === user.device ? (
                  <p>{t("thisDevice")}</p>
                ) : (
                  <button
                    onClick={async () => {
                      if (await ask(t("revokeHint"), t("revoke")))
                        void save("revoke", { id: d.id });
                    }}
                    disabled={busy}
                  >
                    {t("revoke")}
                  </button>
                )}
              </div>
            ),
          )}
        </Panel>
      )}
      {success && (
        <p role="status">
          <ShieldCheck size={17} />
          {t("updated")}
        </p>
      )}
      {err && <p role="alert">{t(err)}</p>}
    </div>
  );
}

function StaffRecords({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState("daily"),
    [error, fail] = useState(false);
  type Related = {
    id: string;
    business_date: string;
    status: string;
    sold: number | null;
    issued: number;
    revenue: number | null;
    kind: string;
    amount_paise: number;
    voided: number;
  };
  const [data, show] = useState<Related[]>();
  useEffect(() => {
    let live = true;
    show(undefined);
    fail(false);
    pages<{ rows: Related[]; more: boolean }>(
      tab === "daily" ? "daily" : "financeList",
      tab === "daily" ? { staff_user: id } : { staff_user: id, type: "salary" },
      () => live,
    )
      .then((d) => {
        if (live) show(d.rows);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [tab, id]);
  return (
    <section className="wsRelated">
      <div className="wsTabs">
        {["daily", "salary"].map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
          >
            {t(k)}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert">{t("service")}</p>
      ) : !data ? (
        <Loader />
      ) : !data.length ? (
        <p>{t("noEntries")}</p>
      ) : (
        <Grid
          key={tab}
          name={"staff-" + tab}
          headers={(tab === "daily"
            ? ["fin_date", "fin_status", "issuedQty", "rep_sold", "rep_revenue"]
            : ["fin_date", "fin_kind", "fin_amount", "fin_status"]
          ).map((k) => t(k))}
          numeric={tab === "daily" ? [2, 3, 4] : [2]}
          rows={data.map((r) => ({
            id: r.id,
            to: tab + "/" + r.id,
            cells:
              tab === "daily"
                ? [
                    r.business_date,
                    t("day_" + r.status),
                    r.issued,
                    r.sold ?? "—",
                    r.revenue == null
                      ? "—"
                      : salaryLabel(i18n.language, r.revenue),
                  ]
                : [
                    r.business_date,
                    t("fin_" + r.kind),
                    salaryLabel(i18n.language, r.amount_paise),
                    r.voided ? t("voidedLoss") : t("fin_posted"),
                  ],
          }))}
        />
      )}
    </section>
  );
}
