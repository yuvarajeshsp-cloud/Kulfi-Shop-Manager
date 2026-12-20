import { DeveloperAccess } from "./Developer";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { Catalog } from "./Catalog";
import { Restock } from "./Restock";
import { Finance } from "./Finance";
import { About, Backup, Presets } from "./Advanced";
import { Info, Archive, Trash2, Wrench } from "lucide-react";
import { Preferences } from "./Preferences";
import type { Locale } from "../../../packages/shared/index";
import { api } from "./access";
import { thumbnail } from "./Catalog";
import { useEffect } from "react";
import { Store, KeyRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Boxes,
  Users,
  Smartphone,
  CloudCheck,
  Tags,
  Package,
  Receipt,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Manage, Language } from "./identity";
import { RecordLink } from "./Records";
import type { Account } from "./access";
import "./settings.css";

export function SettingsHub({
  record,
  user,
  picker,
}: {
  record: string;
  user: Account;
  picker: ReactNode;
}) {
  const { t } = useTranslation();
  const [query, search] = useState("");
  const [section, ...parts] = record.split("/");
  const detail = parts.join("/");
  if (section === "products") return <Catalog configure record={detail} />;
  if (section === "staff")
    return <Manage configure key={record} user={user} record={detail} />;
  if (section === "coverage" || section === "safety")
    return (
      <Restock
        configure
        key={record}
        record={section === "coverage" ? "settings" : detail}
      />
    );
  if (record === "expense-categories")
    return <Finance type="expenses" record="categories" />;
  if (record === "profile" || record === "password")
    return <Business key={record} password={record === "password"} />;
  if (record === "appearance" || record === "dashboard")
    return <Preferences key={record} appearance={record === "appearance"} />;
  if (record === "backup") return <Backup scope={user.franchise} />;
  if (record === "about") return <About />;
  if (record === "developers") return <DeveloperAccess user={user} />;
  if (record === "reasons") return <Presets />;
  if (record === "language")
    return (
      <section className="panel">
        <h2>{t("language")}</h2>
        {picker}
        <p>INR · Asia/Kolkata</p>
      </section>
    );
  if (record)
    return <Manage key={record} settings user={user} record={record} />;
  const groups: [string, [string, string, typeof Tags, string?][]][] = [
    [
      "inventory",
      [
        ["lossPresets", "settings/reasons", Trash2],
        ["categories", "settings/products/categories", Tags, "products"],
        ["products", "settings/products", Package, "selling"],
        [
          "rest_settings",
          "settings/coverage",
          SlidersHorizontal,
          "rest_coverage",
        ],
        ["rest_safety", "settings/safety", Boxes],
      ],
    ],
    [
      "administration",
      [
        ["staff", "settings/staff", Users, "salary"],
        ["fin_categories", "settings/expense-categories", Receipt],
      ],
    ],
    [
      "systemGroup",
      [
        ["changePass", "settings/password", KeyRound],
        ["devices", "settings/devices", Smartphone],
        ["sync", "sync", CloudCheck],
        ["backup", "settings/backup", Archive],
        ["dev_access", "settings/developers", Wrench],
        ["about", "settings/about", Info],
      ],
    ],
  ];
  const matches = (...keys: (string | undefined)[]) =>
    keys.some(
      (k) =>
        k &&
        t(k).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    );
  const business = matches(
    "general",
    "profile",
    "business",
    "contact",
    "address",
    "logo",
  );
  const languages = matches(
    "general",
    "language",
    "defaultLanguage",
    user.defaultLocale,
  );
  const display = matches(
    "general",
    "appearance",
    "dark",
    "compact",
    "larger",
    "dashboard",
    "rep_period",
    "rep_chart",
  );
  const visible = groups
    .map(([key, rows]) => ({
      key,
      rows: rows.filter(([title, , , detail]) =>
        matches(key, title, detail, title === "staff" ? "reset" : undefined),
      ),
    }))
    .filter((g) => g.rows.length);
  return (
    <div className="manage hub">
      <PageActions>
        <label className="searchSettings">
          <Search size={18} />
          <input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </PageActions>
      <div
        className="commonSettings"
        hidden={!business && !languages && !display}
      >
        <div hidden={!business}>
          <Business password={false} />
        </div>
        <div className="quickPrefs" hidden={!languages && !display}>
          <div hidden={!languages}>
            <LanguageSettings user={user} picker={picker} />
          </div>
          <div hidden={!display}>
            <Preferences combined appearance />
          </div>
        </div>
      </div>
      {!business && !languages && !display && !visible.length && (
        <p role="status">{t("noEntries")}</p>
      )}
      {visible.map(({ key, rows }) => (
        <section className="panel" key={key}>
          <h2>{t(key)}</h2>
          {rows.map(([label, to, Icon, detail]) => (
            <RecordLink key={label} to={to}>
              <Icon size={19} />
              <span>
                {t(label)}
                {detail && <small>{t(detail)}</small>}
              </span>
            </RecordLink>
          ))}
        </section>
      ))}
    </div>
  );
}

function LanguageSettings({
  user,
  picker,
}: {
  user: Account;
  picker: ReactNode;
}) {
  const { t } = useTranslation();
  const [locale, change] = useState<Locale>(user.defaultLocale ?? user.locale);
  const [busy, wait] = useState(false);
  const [msg, show] = useState("");
  return (
    <section className="panel languageSettings">
      <div>
        <h2>{t("language")}</h2>
        {picker}
      </div>
      <div>
        <h2>{t("defaultLanguage")}</h2>
        <Language
          label="defaultLanguage"
          value={locale}
          onSelect={(v) => {
            change(v);
            show("");
          }}
        />
      </div>
      <button
        type="button"
        className="action"
        disabled={busy || locale === user.defaultLocale}
        aria-label={t("save") + " · " + t("defaultLanguage")}
        onClick={async () => {
          wait(true);
          show("");
          try {
            await api("defaults", { locale });
            user.defaultLocale = locale;
            show("updated");
          } catch (e) {
            show((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        {t("save")}
      </button>
      {msg && <p role={msg === "updated" ? "status" : "alert"}>{t(msg)}</p>}
    </section>
  );
}

type Profile = {
  name: string;
  address: string;
  contact: string;
  logo: string;
  version: number;
};
function Business({ password }: { password: boolean }) {
  const { t } = useTranslation();
  const [value, set] = useState<Profile>(),
    [msg, show] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!password)
      api<Profile>("profile")
        .then(set)
        .catch((e) => show(e.message));
  }, [password]);
  return (
    <form
      className="panel entry"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        wait(true);
        show("");
        try {
          if (password) {
            if (form.get("password") !== form.get("repeat"))
              throw Error("matchError");
            await api("changePass", {
              current: form.get("current"),
              password: form.get("password"),
            });
            location.reload();
          } else if (value) {
            await api("saveProfile", value);
            window.dispatchEvent(new Event("profileSaved"));
            set({ ...value, version: value.version + 1 });
            show("updated");
          }
        } catch (e) {
          show((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>
        {!password && <Store size={18} />}
        {t(password ? "changePass" : "profile")}
      </h2>
      {password ? (
        ["current", "password", "repeat"].map((key, i) => (
          <label key={key}>
            {t(["password", "newPassword", "repeat"][i])}
            <input
              className="field"
              type="password"
              autoComplete={i ? "new-password" : "current-password"}
              required
              minLength={i ? 12 : 1}
              maxLength={128}
              name={key}
            />
          </label>
        ))
      ) : value ? (
        <>
          {(["name", "address", "contact"] as const).map((k) => (
            <label key={k}>
              {t(k === "name" ? "business" : k)}
              <input
                className="field"
                required={k === "name"}
                maxLength={k === "name" ? 80 : k === "address" ? 300 : 100}
                value={value[k]}
                onChange={(e) => set({ ...value, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            {t("logo")}
            <input
              className="field"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                wait(true);
                try {
                  const logo = await thumbnail(file);
                  set((v) => v && { ...v, logo });
                } catch {
                  show("invalid");
                } finally {
                  wait(false);
                }
              }}
            />
          </label>
          {value.logo && (
            <>
              <img width="84" src={value.logo} alt={t("logo")} />
              <button type="button" onClick={() => set({ ...value, logo: "" })}>
                {t("remove")}
              </button>
            </>
          )}
        </>
      ) : (
        !msg && <Loader />
      )}
      {msg && <p role={msg === "updated" ? "status" : "alert"}>{t(msg)}</p>}
      <button className="action" disabled={busy || (!password && !value)}>
        {t("save")}
      </button>
    </form>
  );
}
