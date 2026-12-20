import { DeveloperAccess } from "./Developer";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { Catalog } from "./Catalog";
import { Restock } from "./Restock";
import { Finance } from "./Finance";
import { About, Backup, Presets } from "./Advanced";
import {
  Info,
  Archive,
  Trash2,
  Wrench,
  Languages,
  Palette,
  Pencil,
} from "lucide-react";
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
  if (record === "appearance")
    return <Preferences key={record} combined appearance />;
  if (record === "dashboard")
    return <Preferences key={record} appearance={false} />;
  if (record === "backup") return <Backup scope={user.franchise} />;
  if (record === "about") return <About />;
  if (record === "developers") return <DeveloperAccess user={user} />;
  if (record === "reasons") return <Presets />;
  if (record === "language")
    return (
      <div className="settingsPage">
        <LanguageSettings user={user} picker={picker} />
        <p className="muted">INR · Asia/Kolkata</p>
      </div>
    );
  if (record)
    return <Manage key={record} settings user={user} record={record} />;
  // Each setting opens its own page; the hub is only a grouped, searchable index.
  const groups: [string, [string, string, typeof Tags, string][]][] = [
    [
      "set_business",
      [
        ["profile", "settings/profile", Store, "set_profileHint"],
        ["language", "settings/language", Languages, "set_languageHint"],
        ["appearance", "settings/appearance", Palette, "set_appearanceHint"],
      ],
    ],
    [
      "set_products",
      [
        [
          "categories",
          "settings/products/categories",
          Tags,
          "set_categoriesHint",
        ],
        ["products", "settings/products", Package, "set_productsHint"],
        ["lossPresets", "settings/reasons", Trash2, "set_reasonsHint"],
        [
          "rest_settings",
          "settings/coverage",
          SlidersHorizontal,
          "set_restockHint",
        ],
        ["rest_safety", "settings/safety", Boxes, "set_safetyHint"],
      ],
    ],
    [
      "set_people",
      [
        ["staff", "settings/staff", Users, "set_staffHint"],
        [
          "fin_categories",
          "settings/expense-categories",
          Receipt,
          "set_expenseHint",
        ],
      ],
    ],
    [
      "set_security",
      [
        ["changePass", "settings/password", KeyRound, "set_passwordHint"],
        ["devices", "settings/devices", Smartphone, "set_devicesHint"],
        ["dev_access", "settings/developers", Wrench, "set_devAccessHint"],
      ],
    ],
    [
      "set_data",
      [
        ["sync", "sync", CloudCheck, "set_syncHint"],
        ["backup", "settings/backup", Archive, "set_backupHint"],
        ["about", "settings/about", Info, "set_aboutHint"],
      ],
    ],
  ];
  const q = query.trim().toLocaleLowerCase();
  const matches = (...keys: string[]) =>
    !q || keys.some((k) => t(k).toLocaleLowerCase().includes(q));
  const visible = groups
    .map(([key, rows]) => ({
      key,
      rows: rows.filter(([title, , , hint]) => matches(key, title, hint)),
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
      {!q && <BusinessCard />}
      {!visible.length && <p role="status">{t("noEntries")}</p>}
      <div className="settingsGroups">
        {visible.map(({ key, rows }) => (
          <section className="panel settingsGroup" key={key}>
            <h2>{t(key)}</h2>
            {rows.map(([label, to, Icon, hint]) => (
              <RecordLink key={label} to={to}>
                <Icon size={19} />
                <span>
                  {t(label)}
                  <small>{t(hint)}</small>
                </span>
              </RecordLink>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

// Who this is: the business name and logo, with a way to edit them.
function BusinessCard() {
  const { t } = useTranslation();
  const [p, set] = useState<{ name: string; logo: string; contact: string }>();
  useEffect(() => {
    api<{ name: string; logo: string; contact: string }>("profile")
      .then(set)
      .catch(() => {});
  }, []);
  return (
    <section className="panel businessCard">
      {p?.logo ? (
        <img src={p.logo} alt="" />
      ) : (
        <span className="businessMark" aria-hidden="true">
          <Store size={26} />
        </span>
      )}
      <div>
        <strong>{p?.name || t("profile")}</strong>
        <small>{p?.contact || t("set_profileHint")}</small>
      </div>
      <a className="action" href="#owner/settings/profile">
        <Pencil size={16} />
        {t("edit")}
      </a>
    </section>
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
