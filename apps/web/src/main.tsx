import { DeveloperSetup, DeveloperTools } from "./Developer";
import { PageActions, ActionSlots } from "./PageActions";
import { reportTypes } from "../../../packages/shared/reports";
import { Loader } from "./Loader";
import { Personalize } from "./Preferences";
import { SettingsHub } from "./Settings";
import { Reports } from "./Reports";
import { Dashboard } from "./DashboardAnalytics";
import { Restock } from "./Restock";
import { Finance } from "./Finance";
import "./finance.css";
import { ShopLoss } from "./ShopLoss";
import { StaffCollection } from "./Settlement";
import { Returns } from "./Returns";
import { Daily, StaffStock, useAssigned } from "./Daily";
import { Kiosk, useKioskLock } from "./Kiosk";
import { SyncDetails } from "./SyncDetails";
import { Stock } from "./Stock";
import { Catalog } from "./Catalog";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useTranslation, initReactI18next } from "react-i18next";
import i18n from "i18next";
import { registerSW } from "virtual:pwa-register";
import {
  LayoutDashboard,
  Package,
  IceCreamBowl,
  ShoppingBag,
  Truck,
  ClipboardList,
  Users,
  Wallet,
  ReceiptText,
  ChartColumn,
  Settings,
  CloudCheck,
  Languages,
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  CalendarDays,
  Undo2,
  Send,
  Ellipsis,
  CloudOff,
  ShieldCheck,
  UserRound,
  Calculator,
  Wrench,
  Menu,
} from "lucide-react";
import { date, health } from "../../../packages/shared";
import { Button, Panel, Status } from "../../../packages/ui";
import { db } from "./offline";
import "./style.css";
import { Gate, Manage } from "./identity";
import { Suppliers } from "./Suppliers";
import { api, type Account } from "./access";
const resources = Object.fromEntries(
  Object.entries(
    import.meta.glob("./locales/*.json", { eager: true, import: "default" }),
  ).map(([path, translation]) => [
    path.slice(-10, -5),
    { translation: translation as Record<string, string> },
  ]),
);
const owner = [
  "dashboard",
  "daily",
  "inventory",
  "products",
  "purchases",
  "suppliers",
  "kiosk",
  "staff",
  "salary",
  "expenses",
  "reports",
  "settings",
];
const worker = [
  "today",
  "kiosk",
  "returns",
  "collection",
  "submit",
  "sync",
  "language",
];
const icons: Record<string, typeof Package> = {
  dashboard: LayoutDashboard,
  inventory: Package,
  products: IceCreamBowl,
  purchases: ShoppingBag,
  suppliers: Truck,
  daily: ClipboardList,
  staff: Users,
  salary: Wallet,
  expenses: ReceiptText,
  reports: ChartColumn,
  settings: Settings,
  today: Package,
  returns: Undo2,
  collection: Wallet,
  submit: Send,
  sync: CloudCheck,
  language: Languages,
  more: Ellipsis,
  kiosk: Calculator,
  developer: Wrench,
};
let storageError = false;
async function boot() {
  if ("serviceWorker" in navigator) registerSW({ immediate: true });
  const pref = await db.preferences.get("locale").catch(() => {
    storageError = true;
    return undefined;
  });
  await i18n.use(initReactI18next).init({
    resources,
    lng: pref?.value ?? "en-IN",
    fallbackLng: "en-IN",
    interpolation: { escapeValue: false },
  });
  // A developer invite link (?dev=…) opens its own one-time setup form.
  if (new URLSearchParams(location.search).has("dev")) {
    document.getElementById("splash")?.remove();
    createRoot(document.getElementById("root")!).render(<DeveloperSetup />);
    return;
  }
  createRoot(document.getElementById("root")!).render(
    <Gate>
      {(props) => (
        <Personalize
          key={props.user.id}
          scope={props.user.franchise + ":" + props.user.id}
        >
          <App key={props.user.id} {...props} />
        </Personalize>
      )}
    </Gate>,
  );
}
void boot();
function AccountMenu({
  name,
  role,
  exit,
}: {
  name: string;
  role: string;
  exit: React.ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const element = menu.current!;
    const close = () => {
      element.open = false;
    };
    const outside = (event: Event) => {
      if (!element.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (element.open && event.key === "Escape") {
        close();
        element.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
    };
  }, []);
  return (
    <details ref={menu} className="accountMenu">
      <summary aria-label={name + " · " + role}>
        <UserRound size={21} />
      </summary>
      <div className="accountPopover">
        <span>
          {name} · {role}
        </span>
        {exit}
      </div>
    </details>
  );
}
function useCompact() {
  const [compact, setCompact] = useState(
    () => window.matchMedia("(max-width: 900px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return compact;
}

function OwnerReports({ active, record }: { active: boolean; record: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(active);
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const current = group.current?.querySelector('[aria-current="page"]');
    if (current) current.scrollIntoView({ block: "nearest" });
    else group.current?.scrollIntoView({ block: "start" });
  }, [open, record]);
  useEffect(() => {
    setOpen(active);
  }, [active, record]);
  return (
    <div className="reportNav" ref={group}>
      <button
        type="button"
        aria-controls="reportLinks"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ChartColumn size={20} />
        {t("reports")}
        <ChevronRight size={16} />
      </button>
      <div id="reportLinks" hidden={!open}>
        {reportTypes.map((id) => (
          <a
            key={id}
            aria-current={active && id === record ? "page" : undefined}
            href={"#owner/reports/" + id}
          >
            {t("rep_" + id)}
          </a>
        ))}
      </div>
    </div>
  );
}
function ownerPath(value: string) {
  const device = value.match(/^staff\/[^/]+\/([^/]+)$/);
  if (device) return "settings/devices/" + device[1];
  if (value === "language") return "settings/language";
  if (value.startsWith("purchases/suppliers"))
    return value.slice("purchases/".length);
  if (value === "expenses/categories") return "settings/expense-categories";
  if (value === "inventory/restock/settings") return "settings/coverage";
  // Products (with categories) live only under the Products menu.
  if (/^settings\/products(\/|$)/.test(value))
    return value.slice("settings/".length);
  return value;
}
function App({
  user,
  language: picker,
  exit,
  offline,
}: {
  user: Account;
  language: React.ReactNode;
  exit: React.ReactNode;
  offline: boolean;
}) {
  const { t } = useTranslation();
  const [start, setStart] = useState<HTMLDivElement | null>(null);
  const [end, setEnd] = useState<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [hash, setHash] = useState(location.hash);
  const compact = useCompact();
  const raw = hash.slice(1).split("/").slice(1).join("/");
  const route = user.role === "owner" ? ownerPath(raw) : raw;
  const [path, ...segments] = route.split("/");
  useEffect(() => {
    if (raw !== route) location.replace("#owner/" + route);
  }, [raw, route]);
  const record = segments.join("/");
  const staff = user.role === "staff",
    nav = staff ? worker : user.developer ? [...owner, "developer"] : owner,
    root = nav[0];
  const page = [...nav, "more", "language", "sync"].includes(path)
    ? path
    : root;
  const link = (name: string) => "#" + (staff ? "staff" : "owner") + "/" + name;
  const [server, setServer] = useState("checking"),
    [ready, setReady] = useState(false),
    [error, setError] = useState(storageError);
  const assignment = useAssigned(
    [user.franchise, user.id, user.device].join(":"),
    staff,
    offline,
  );
  const kioskLocked = useKioskLock(user);
  const [existingCount, setCount] = useState(0),
    [now, setNow] = useState(new Date());
  const count = staff ? assignment.ops.length : existingCount;
  const lang = i18n.language;
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t(page) + " · " + t("brand");
  }, [lang, page, t]);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [hash]);
  async function probe() {
    setServer("checking");
    try {
      if (location.protocol === "file:") throw Error();
      const r = await fetch("/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) throw Error();
      health.parse(await r.json());
      setServer("online");
    } catch {
      setServer("offline");
    }
  }
  useEffect(() => {
    const change = () => setHash(location.hash),
      offline = () => setServer("offline");
    const timer = setInterval(() => {
      setNow(new Date());
      void probe();
    }, 60000);
    window.addEventListener("hashchange", change);
    window.addEventListener("offline", offline);
    window.addEventListener("online", probe);
    void probe();
    db.outbox
      .where("scope")
      .equals(user.franchise + ":" + user.id + ":" + user.device)
      .filter((o) => o.state !== "synced")
      .count()
      .then(setCount)
      .catch(() => setError(true));
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.ready.then(() => setReady(true));
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", probe);
    };
  }, []);
  const [logo, setLogo] = useState("");
  useEffect(() => {
    if (staff) return;
    let active = true;
    const refresh = () => {
      void api<{ logo: string }>("profile")
        .then((v) => {
          if (active) setLogo(v.logo);
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener("profileSaved", refresh);
    return () => {
      active = false;
      window.removeEventListener("profileSaved", refresh);
    };
  }, [staff]);
  const brand = (
    <a className="brand" href={link(root)}>
      <img src={logo || "/mark.svg"} alt="" />
      <div>
        {t("brand")}
        <small>{t("sub")}</small>
      </div>
    </a>
  );
  const row = (name: string, short = name, active = page === name) => {
    const Icon = icons[name];
    return (
      <a
        key={name}
        href={link(name)}
        aria-current={active ? "page" : undefined}
      >
        <span>
          <Icon size={20} />
        </span>
        {t(short)}
        <ChevronRight className="chev" size={17} />
      </a>
    );
  };
  const status =
    server === "checking" && !offline ? (
      <Loader small />
    ) : (
      <Status
        ok={!offline && server === "online"}
        label={t(offline ? "offline" : server)}
      />
    );
  const checkConnection = (
    <Button
      disabled={server === "checking"}
      onClick={() => {
        void probe();
        if (staff) assignment.retry();
        void navigator.storage?.persist?.().catch(() => false);
      }}
    >
      <RefreshCw size={16} />
      {server === "checking" ? <Loader small /> : t("check")}
    </Button>
  );
  const sync = (
    <Panel title={t("sync")}>
      <dl>
        <div>
          <dt>{t("api")}</dt>
          <dd>{status}</dd>
        </div>
        <div>
          <dt>{t("queue")}</dt>
          <dd>{error ? "—" : count.toLocaleString(lang)}</dd>
        </div>
        <div>
          <dt>{t("last")}</dt>
          <dd>
            {assignment.last
              ? new Date(assignment.last).toLocaleString(lang, {
                  timeZone: "Asia/Kolkata",
                })
              : t("never")}
          </dd>
        </div>
      </dl>
      {staff && (
        <SyncDetails
          scope={[user.franchise, user.id, user.device].join(":")}
          state={assignment}
        />
      )}
      {page === "sync" ? (
        <PageActions>{checkConnection}</PageActions>
      ) : (
        checkConnection
      )}
    </Panel>
  );
  // Phone bottom menu: Kiosk is in the middle for everyone, highlighted.
  // The owner's other pages open from the menu icon in the phone header.
  const mobile = staff
    ? ["today", "returns", "kiosk", "collection"]
    : ["dashboard", "daily", "kiosk", "inventory", "staff"];
  const mobileTabs = staff ? [...mobile, "more"] : mobile;
  // -1 when the open page is not in the bar: then no tab is raised.
  const openTab = mobileTabs.indexOf(
    staff && !mobile.includes(page) ? "more" : page,
  );
  const mobileLabel: Record<string, string> = {
    dashboard: "home",
    today: "home",
    daily: "day",
    returns: "day",
    kiosk: "kiosk",
    inventory: "stock",
    staff: "shortStaff",
    collection: "collection",
    more: "more",
  };
  // Locked kiosk: only billing is reachable until the exit code is entered.
  if (kioskLocked)
    return (
      <div className="kioskOnly">
        <Kiosk user={user} state={assignment} locked />
      </div>
    );
  return (
    <>
      <aside>
        {brand}
        <nav>
          {nav.map((n) =>
            n === "reports" ? (
              <OwnerReports
                key={n}
                active={page === "reports"}
                record={record || reportTypes[0]}
              />
            ) : (
              row(n)
            ),
          )}
        </nav>
        <a className="foot" href={link("sync")}>
          <ShieldCheck size={19} />
          {t(
            ready
              ? "saved"
              : location.protocol === "file:"
                ? "preview"
                : "pending",
          )}
        </a>
      </aside>
      <div className="workspace">
        <header>
          {brand}
          <span className="headerDate">
            <CalendarDays size={16} />
            {date(lang, now)}
          </span>
          <div className="tools">
            <a href={link("sync")}>
              <span
                className={
                  "mobileSyncIcon " +
                  (!offline && server === "online" ? "good" : "warn")
                }
                aria-hidden="true"
              >
                {!offline && server === "online" ? (
                  <CloudCheck size={21} />
                ) : (
                  <CloudOff size={21} />
                )}
              </span>
              {status}
            </a>
            {!staff && (
              <a
                className="mobileMore"
                href={link("more")}
                aria-label={t("more")}
                title={t("more")}
                aria-current={
                  !mobile.includes(page) && page !== "settings"
                    ? "page"
                    : undefined
                }
              >
                <Menu size={22} />
              </a>
            )}
            <a
              className="languageLink"
              href={link(staff ? "language" : "settings/language")}
              aria-label={t("language")}
              title={t("language")}
            >
              <Languages size={21} />
            </a>
          </div>
          <AccountMenu
            name={user.name}
            role={t(staff ? "shortStaff" : "owner")}
            exit={exit}
          />
        </header>
        <main className={page === "kiosk" ? "kioskMain" : undefined}>
          {error && <p role="alert">{t("failed")}</p>}
          {count > 0 && <p role="alert">{t("unsent")}</p>}
          {server === "offline" && (
            <p className="notice">
              <CloudOff size={18} />
              {t("offline")} ·{" "}
              {t(
                ready
                  ? "saved"
                  : location.protocol === "file:"
                    ? "preview"
                    : "pending",
              )}
            </p>
          )}
          <ActionSlots.Provider value={{ start, end }}>
            <div
              className={
                "title" +
                (page === root ? " rootTitle" : "") +
                (page === "kiosk" ? " kioskTitle" : "")
              }
            >
              <h1 ref={heading} tabIndex={-1}>
                {t(page)}
              </h1>
              {page !== root ? (
                <a
                  className="back"
                  aria-label={t("back")}
                  title={t("back")}
                  href={
                    page === "reports" && !compact
                      ? link(root)
                      : record
                        ? link(
                            // The day view (daily/on/<date>) goes back to the list.
                            page === "daily" && segments[0] === "on"
                              ? page
                              : [page, ...segments.slice(0, -1)].join("/"),
                          )
                        : link(root)
                  }
                >
                  <ArrowLeft size={21} />
                </a>
              ) : (
                compact && <span>{date(lang, now)}</span>
              )}
              <div className="pageActions start" ref={setStart} />
              <div className="pageActions end" ref={setEnd} />
            </div>
            {page === root ? (
              <>
                {staff ? (
                  <StaffStock
                    state={assignment}
                    action={
                      <a className="action" href={link("sync")}>
                        {t("sync")}
                      </a>
                    }
                  />
                ) : (
                  <Dashboard online={server === "online" && !offline} />
                )}
                {staff && (
                  <div className="gridbox">
                    <Panel title={t("quick")}>
                      <div className="list">
                        {(staff
                          ? worker.slice(1, 4)
                          : ["inventory", "products", "purchases", "staff"]
                        ).map((n) => row(n))}
                      </div>
                    </Panel>
                    {sync}
                  </div>
                )}
              </>
            ) : (
              <>
                {staff && (page === "collection" || page === "submit") ? (
                  <div className="catalog dailyPage">
                    <StaffCollection
                      key={page + record}
                      state={assignment}
                      scope={[user.franchise, user.id, user.device].join(":")}
                      record={record}
                      submitPage={page === "submit"}
                    />
                  </div>
                ) : page === "kiosk" ? (
                  <Kiosk user={user} state={assignment} />
                ) : staff && page === "returns" ? (
                  <Returns state={assignment} record={record} key={record} />
                ) : !staff && page === "reports" ? (
                  <Reports
                    key={record}
                    user={user}
                    record={record || (!compact ? reportTypes[0] : "")}
                  />
                ) : !staff && (page === "salary" || page === "expenses") ? (
                  <Finance key={page + record} type={page} record={record} />
                ) : !staff && page === "daily" ? (
                  <Daily record={record} />
                ) : !staff &&
                  page === "inventory" &&
                  segments[0] === "restock" ? (
                  <Restock record={segments[1] || ""} />
                ) : !staff &&
                  page === "inventory" &&
                  segments[0] === "losses" ? (
                  <ShopLoss record={segments[1] || ""} />
                ) : !staff && page === "suppliers" ? (
                  <Suppliers
                    key={segments.join("/")}
                    record={segments[0] || ""}
                    edit={segments[1] === "edit"}
                  />
                ) : !staff && (page === "inventory" || page === "purchases") ? (
                  <Stock
                    record={record}
                    scope={[user.franchise, user.id, user.device].join(":")}
                    key={page}
                    purchase={page === "purchases"}
                  />
                ) : !staff && page === "products" ? (
                  <Catalog record={record} />
                ) : page === "sync" ? (
                  sync
                ) : page === "language" ? (
                  picker
                ) : !staff && page === "settings" ? (
                  <SettingsHub record={record} picker={picker} user={user} />
                ) : !staff && page === "staff" ? (
                  <Manage
                    record={record}
                    key={page + record}
                    user={user}
                    configure
                  />
                ) : !staff && page === "developer" && user.developer ? (
                  <DeveloperTools />
                ) : page === "more" ? (
                  <div className="panel list">
                    {nav.filter((n) => !mobile.includes(n)).map((n) => row(n))}
                  </div>
                ) : (
                  <section className="panel blank">
                    <ClipboardList size={32} />
                    <h2>{t("preview")}</h2>
                    <p>{t("later")}</p>
                  </section>
                )}
              </>
            )}
          </ActionSlots.Provider>
        </main>
        {/* The Thulir tracker's floating bar: the open tab's icon sits in a
            circle, in a notch that slides between the tabs. */}
        <nav className="mobile">
          <div
            className="mobileBar"
            style={
              {
                "--tabs": mobileTabs.length,
                "--tab": openTab,
              } as React.CSSProperties
            }
          >
            {openTab >= 0 && <i className="mobileBubble" aria-hidden />}
            {mobileTabs.map((n, i) => {
              const Icon = icons[n];
              return (
                <a
                  key={n}
                  href={link(n)}
                  className={n === "kiosk" ? "kioskTab" : undefined}
                  aria-current={i === openTab ? "page" : undefined}
                >
                  {n === "kiosk" ? (
                    <picture className="kioskLogo">
                      <source
                        media="(prefers-reduced-motion: reduce)"
                        srcSet="/mark.svg"
                      />
                      <img src="/melting-v2.gif" alt="" />
                    </picture>
                  ) : (
                    <Icon size={22} />
                  )}
                  <span>{t(mobileLabel[n])}</span>
                </a>
              );
            })}
          </div>
        </nav>
      </div>
    </>
  );
}
