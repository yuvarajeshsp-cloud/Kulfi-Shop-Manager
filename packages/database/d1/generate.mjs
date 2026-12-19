import { model } from "./model.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { views } from "./views.mjs";
const dir = "packages/database/d1/migrations/";
mkdirSync(dir, { recursive: true });
const sep = ";\n--> statement-breakpoint\n";
const save = (file, items) =>
  writeFileSync(dir + file + ".sql", items.join(sep) + ";\n");
const tables = [],
  indexes = [],
  guards = [];
const immutable = new Set([
  "stock_ledger",
  "product_price_history",
  "stock_allocations",
  "salary_transactions",
  "expenses",
  "audit_logs",
  "sync_logs",
  "inventory_lots",
]);
const now = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const fk = (fields, parent, target = "id") =>
  "FOREIGN KEY(franchise_id," +
  fields +
  ") REFERENCES " +
  parent +
  "(franchise_id," +
  target +
  ")";
const allowed = (key, values) =>
  key + " IN ('" + values.split("/").join("','") + "')";
function col(key, type) {
  const nullok = type.endsWith("?"),
    t = type.replace("?", "");
  const numeric = ["nat", "pos", "flag", "money", "cost"].includes(t);
  const uuid = t === "uuid" || t.startsWith("@");
  const condition = uuid
    ? `length(${key})=36 AND substr(${key},9,1)='-' AND substr(${key},14,1)='-' AND substr(${key},19,1)='-' AND substr(${key},24,1)='-' AND length(replace(${key},'-',''))=32 AND replace(${key},'-','') NOT GLOB '*[^a-f0-9]*'`
    : numeric
      ? `typeof(${key})='integer' AND ${key} BETWEEN ${t === "pos" ? 1 : 0} AND ${t === "flag" ? 1 : 9007199254740991}`
      : t === "locale"
        ? allowed(key, "en-IN/ta-IN/te-IN/kn-IN/ml-IN")
        : t === "ist"
          ? key + "='Asia/Kolkata'"
          : t === "day"
            ? `length(${key})=10 AND date(${key},'+0 days') IS ${key}`
            : t === "utc"
              ? `datetime(${key}) IS NOT NULL AND ${key} GLOB '????-??-??T??:??:??*Z'`
              : t === "json"
                ? `json_valid(${key}) AND json_type(${key})='object'`
                : t.includes("/")
                  ? allowed(key, t)
                  : `length(trim(${key}))>0`;
  return (
    key +
    " " +
    (numeric ? "INTEGER" : "TEXT") +
    (nullok ? "" : " NOT NULL") +
    " CHECK(" +
    (nullok ? key + " IS NULL OR " : "") +
    condition +
    ")"
  );
}
const extra = {
  users: [
    "CHECK(mobile IS NOT NULL OR (role='owner' AND email IS NOT NULL))",
    "CHECK(created_by IS NOT NULL OR role='owner')",
  ],
  products: ["CHECK(target_stock>=min_stock)"],
  purchase_items: ["UNIQUE(franchise_id,id,product_id)"],
  inventory_lots: [
    "UNIQUE(franchise_id,id,product_id)",
    fk("purchase_item_id,product_id", "purchase_items", "id,product_id"),
  ],
  daily_sessions: [
    "CHECK(status!='closed' OR (closed_at IS NOT NULL AND closed_by IS NOT NULL))",
    "CHECK(status!='reopened' OR reopen_reason IS NOT NULL)",
  ],
  stock_allocations: ["UNIQUE(franchise_id,id,session_id,product_id)"],
  stock_returns: ["CHECK((usable_qty IS NULL)=(verified_by IS NULL))"],
  wastage: [
    "CHECK((session_id IS NULL)=(allocation_id IS NULL))",
    fk(
      "allocation_id,session_id,product_id",
      "stock_allocations",
      "id,session_id,product_id",
    ),
  ],
  cash_settlements: [
    "CHECK((verified_by IS NULL AND handover IS NULL AND verified_upi IS NULL) OR (verified_by IS NOT NULL AND handover IS NOT NULL AND verified_upi IS NOT NULL))",
  ],
  expenses: [
    "CHECK(source!='sales_cash' OR (session_id IS NOT NULL AND method='cash'))",
  ],
  salary_transactions: ["CHECK(period_end>=period_start)"],
  stock_ledger: [
    "CHECK((kind='receipt' AND session_id IS NULL) OR kind='loss' OR (kind IN ('issue','return','sale') AND session_id IS NOT NULL))",
  ],
};
function trigger(name, event, table, when, body) {
  guards.push(
    `CREATE TRIGGER ${name} ${event} ON ${table}${when ? " WHEN " + when : ""} BEGIN ${body}; END`,
  );
}
function block(name, event, table, when = "") {
  trigger(name, event, table, when, "SELECT RAISE(ABORT,'" + name + "')");
}
for (const [name, { columns, keys }] of Object.entries(model)) {
  const tenant = name !== "franchises";
  const fields = [col("id", "uuid") + " PRIMARY KEY"],
    constraints = [];
  if (tenant) {
    fields.push(
      "franchise_id TEXT NOT NULL REFERENCES franchises(id)",
      col("created_by", name === "users" ? "uuid?" : "uuid"),
    );
    constraints.push("UNIQUE(franchise_id,id)", fk("created_by", "users"));
  }
  fields.push(
    "created_at TEXT NOT NULL DEFAULT (" + now + ")",
    "updated_at TEXT NOT NULL DEFAULT (" + now + ")",
    "version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)",
  );
  for (const [k, v] of Object.entries(columns)) {
    fields.push(col(k, v));
    if (v.startsWith("@")) constraints.push(fk(k, v.slice(1).replace("?", "")));
  }
  if (columns.lot_id)
    constraints.push(
      fk("lot_id,product_id", "inventory_lots", "id,product_id"),
    );
  if (name === "stock_ledger") {
    const signed = "(CASE WHEN reversal_of IS NULL THEN qty ELSE -qty END)";
    fields.push(
      "shop_delta INTEGER GENERATED ALWAYS AS (" +
        signed +
        " * CASE WHEN kind IN ('receipt','return') THEN 1 WHEN kind='issue' OR (kind='loss' AND session_id IS NULL) THEN -1 ELSE 0 END) STORED",
      "staff_delta INTEGER GENERATED ALWAYS AS (" +
        signed +
        " * CASE WHEN kind='issue' THEN 1 WHEN session_id IS NOT NULL THEN -1 ELSE 0 END) STORED",
    );
  }
  tables.push(
    "CREATE TABLE " +
      name +
      " (\n  " +
      [...fields, ...constraints, ...(extra[name] || [])].join(",\n  ") +
      "\n) STRICT",
  );
  for (const [k, cols] of keys) {
    const expression = cols
      .replace("lot_id", "coalesce(lot_id,'')")
      .replace(/^email$/, "email COLLATE NOCASE");
    indexes.push(
      "CREATE " +
        (k === "U" ? "UNIQUE " : "") +
        "INDEX ix_" +
        name +
        "_" +
        cols.replaceAll(",", "_") +
        " ON " +
        name +
        "(franchise_id," +
        expression +
        ")",
    );
  }
  block(name + "_retain", "BEFORE DELETE", name);
  block(
    name + "_guard",
    "BEFORE UPDATE",
    name,
    immutable.has(name)
      ? ""
      : "NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1" +
          (tenant
            ? " OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by"
            : ""),
  );
}
indexes.push(
  "CREATE INDEX ix_ledger_source ON stock_ledger(franchise_id,kind,source_id) WHERE reversal_of IS NULL",
  "CREATE UNIQUE INDEX ix_accrual ON salary_transactions(franchise_id,staff_id,period_start,period_end) WHERE kind='accrual'",
  "CREATE INDEX ix_balance ON stock_ledger(franchise_id,product_id,lot_id)",
);
const scope = "franchise_id=NEW.franchise_id";
const owner = (field) =>
  `NOT EXISTS(SELECT 1 FROM users WHERE ${scope} AND id=NEW.${field} AND role='owner' AND status='active')`;
block(
  "staff_only",
  "BEFORE INSERT",
  "staff_profiles",
  `NOT EXISTS(SELECT 1 FROM users WHERE ${scope} AND id=NEW.user_id AND role='staff')`,
);
for (const [name, field] of [
  ["wastage", "created_by"],
  ["stock_ledger", "created_by"],
  ["stock_returns", "verified_by"],
  ["cash_settlements", "verified_by"],
  ["daily_sessions", "closed_by"],
  ["daily_sessions", "reopened_by"],
  ["expenses", "created_by"],
  ["salary_transactions", "created_by"],
  ["stock_allocations", "created_by"],
  ["purchases", "created_by"],
]) {
  for (const event of ["INSERT", "UPDATE"])
    if (event === "INSERT" || !immutable.has(name))
      block(
        "owner_" + name + "_" + field + "_" + event,
        "BEFORE " + event,
        name,
        "NEW." + field + " IS NOT NULL AND " + owner(field),
      );
}
block(
  "locked_price",
  "BEFORE INSERT",
  "stock_allocations",
  `EXISTS(SELECT 1 FROM stock_allocations WHERE ${scope} AND session_id=NEW.session_id AND product_id=NEW.product_id AND selling_paise<>NEW.selling_paise)`,
);
block(
  "posted_purchase",
  "BEFORE UPDATE",
  "purchases",
  "OLD.status='confirmed'",
);
block("draft_purchase", "BEFORE INSERT", "purchases", "NEW.status<>'draft'");
block(
  "receipt_total",
  "BEFORE UPDATE",
  "purchases",
  `NEW.status='confirmed' AND NEW.total_paise IS NOT (SELECT sum(unit_paise*qty) FROM purchase_items WHERE ${scope} AND purchase_id=NEW.id)`,
);
for (const event of ["INSERT", "UPDATE"]) {
  block(
    "purchase_lines_" + event,
    "BEFORE " + event,
    "purchase_items",
    `EXISTS(SELECT 1 FROM purchases WHERE ${scope} AND id=NEW.purchase_id AND status='confirmed')` +
      (event === "UPDATE" ? " OR NEW.purchase_id<>OLD.purchase_id" : ""),
  );
  block(
    "returns_limit_" + event,
    "BEFORE " + event,
    "stock_returns",
    `EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND (NEW.reported_qty>a.issued_qty OR coalesce(NEW.usable_qty,0)+coalesce((SELECT sum(qty) FROM wastage WHERE ${scope} AND allocation_id=a.id),0)>a.issued_qty))`,
  );
  block(
    "loss_limit_" + event,
    "BEFORE " + event,
    "wastage",
    `NEW.allocation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND NEW.qty+coalesce((SELECT sum(qty) FROM wastage WHERE ${scope} AND allocation_id=a.id AND id<>NEW.id),0)+coalesce((SELECT usable_qty FROM stock_returns WHERE ${scope} AND allocation_id=a.id),0)<=a.issued_qty)`,
  );
  for (const name of [
    "cash_settlements",
    "stock_returns",
    "wastage",
    "stock_allocations",
    "expenses",
  ]) {
    if (event === "UPDATE" && immutable.has(name)) continue;
    const session = (prefix) =>
      name === "stock_returns"
        ? `(SELECT session_id FROM stock_allocations WHERE ${scope} AND id=${prefix}.allocation_id)`
        : prefix + ".session_id";
    block(
      "closed_" + name + "_" + event,
      "BEFORE " + event,
      name,
      `EXISTS(SELECT 1 FROM daily_sessions WHERE ${scope} AND status='closed' AND (id=${session("NEW")}${event === "UPDATE" ? " OR id=" + session("OLD") : ""}))`,
    );
  }
}
block(
  "closed_session",
  "BEFORE UPDATE",
  "daily_sessions",
  "OLD.status='closed' AND (NEW.status<>'reopened' OR NEW.reopen_reason IS NULL OR NEW.staff_id<>OLD.staff_id OR NEW.business_date<>OLD.business_date)",
);
block(
  "ledger_closed",
  "BEFORE INSERT",
  "stock_ledger",
  `EXISTS(SELECT 1 FROM daily_sessions WHERE ${scope} AND id=NEW.session_id AND status='closed')`,
);
block(
  "reverse_exact",
  "BEFORE INSERT",
  "stock_ledger",
  `NEW.reversal_of IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger WHERE ${scope} AND id=NEW.reversal_of AND reversal_of IS NULL AND qty=NEW.qty AND source_id=NEW.source_id AND lot_id IS NEW.lot_id AND session_id IS NEW.session_id AND unit_micro=NEW.unit_micro AND product_id=NEW.product_id AND kind=NEW.kind)`,
);
const match =
  "a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro";
const sources = {
  receipt:
    "purchase_items a JOIN purchases p ON p.franchise_id=a.franchise_id AND p.id=a.purchase_id WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.id=NEW.source_id AND p.status='confirmed' AND a.qty=NEW.qty AND a.unit_paise*10000=NEW.unit_micro AND NEW.lot_id IS (SELECT id FROM inventory_lots WHERE franchise_id=a.franchise_id AND purchase_item_id=a.id)",
  issue:
    "stock_allocations a WHERE " +
    match +
    " AND a.id=NEW.source_id AND a.issued_qty=NEW.qty",
  return:
    "stock_returns r JOIN stock_allocations a ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE " +
    match +
    " AND r.id=NEW.source_id AND r.usable_qty=NEW.qty",
  sale:
    "stock_allocations a JOIN stock_returns r ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE " +
    match +
    " AND a.id=NEW.source_id AND a.issued_qty-r.usable_qty-coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=a.franchise_id AND allocation_id=a.id),0)=NEW.qty",
  loss:
    "wastage a WHERE " + match + " AND a.id=NEW.source_id AND a.qty=NEW.qty",
};
for (const [kind, query] of Object.entries(sources))
  block(
    "source_" + kind,
    "BEFORE INSERT",
    "stock_ledger",
    `NEW.kind='${kind}' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM ${query})`,
  );
for (const area of ["shop", "staff"])
  block(
    "negative_" + area,
    "AFTER INSERT",
    "stock_ledger",
    `NEW.${area}_delta<0 AND (SELECT sum(${area}_delta) FROM stock_ledger WHERE ${scope} AND product_id=NEW.product_id AND lot_id IS NEW.lot_id${area === "staff" ? " AND session_id=NEW.session_id" : ""})<0`,
  );
block(
  "duplicate_post",
  "BEFORE INSERT",
  "stock_ledger",
  `NEW.reversal_of IS NULL AND EXISTS(SELECT 1 FROM stock_ledger l WHERE l.franchise_id=NEW.franchise_id AND l.kind=NEW.kind AND l.source_id=NEW.source_id AND l.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id))`,
);
block(
  "reopen_owner",
  "BEFORE UPDATE",
  "daily_sessions",
  "NEW.status='reopened' AND (NEW.reopened_by IS NULL OR NEW.reopen_reason IS NULL)",
);
block(
  "session_identity",
  "BEFORE UPDATE",
  "daily_sessions",
  "NEW.staff_id<>OLD.staff_id OR NEW.business_date<>OLD.business_date",
);
block(
  "session_initial",
  "BEFORE INSERT",
  "daily_sessions",
  "NEW.status<>'allocated'",
);
block(
  "close_incomplete",
  "BEFORE UPDATE",
  "daily_sessions",
  `NEW.status='closed' AND (
 OLD.status NOT IN ('pending','reopened') OR
 NOT EXISTS(SELECT 1 FROM cash_settlements WHERE ${scope} AND session_id=NEW.id AND verified_by IS NOT NULL) OR
 NOT EXISTS(SELECT 1 FROM stock_allocations WHERE ${scope} AND session_id=NEW.id) OR
 EXISTS(SELECT 1 FROM stock_allocations a LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id WHERE a.franchise_id=NEW.franchise_id AND a.session_id=NEW.id AND (r.usable_qty IS NULL OR
 a.issued_qty IS NOT (SELECT sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.source_id=a.id AND l.kind='issue') OR
 0 IS NOT (SELECT sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.session_id=a.session_id AND l.product_id=a.product_id AND l.lot_id IS a.lot_id))))`,
);
const uuid =
  "lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))";
const snapshot = (p) =>
  "json_object('status'," +
  p +
  ".status,'version'," +
  p +
  ".version,'closed_at'," +
  p +
  ".closed_at,'closed_by'," +
  p +
  ".closed_by)";
trigger(
  "session_audit",
  "AFTER UPDATE",
  "daily_sessions",
  "NEW.status<>OLD.status AND NEW.status IN ('closed','reopened')",
  `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,before_json,after_json,reason) VALUES(${uuid},NEW.franchise_id,CASE NEW.status WHEN 'closed' THEN NEW.closed_by ELSE NEW.reopened_by END,'daily_sessions',NEW.id,NEW.status,${snapshot("OLD")},${snapshot("NEW")},CASE WHEN NEW.status='reopened' THEN NEW.reopen_reason END)`,
);
for (const [table, fields] of Object.entries({
  stock_returns: ["allocation_id"],
  wastage: [
    "session_id",
    "allocation_id",
    "product_id",
    "lot_id",
    "business_date",
    "unit_micro",
    "operation_id",
  ],
  cash_settlements: ["session_id", "operation_id"],
  devices: ["user_id", "device_key"],
  staff_profiles: ["user_id"],
  purchases: ["operation_id"],
})) {
  block(
    "identity_" + table,
    "BEFORE UPDATE",
    table,
    fields.map((k) => "NEW." + k + " IS NOT OLD." + k).join(" OR "),
  );
}
block(
  "posted_loss_guard",
  "BEFORE UPDATE",
  "wastage",
  `EXISTS(SELECT 1 FROM stock_ledger l WHERE l.franchise_id=NEW.franchise_id AND l.kind='loss' AND l.source_id=NEW.id AND l.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id))`,
);
block(
  "late_lot",
  "BEFORE INSERT",
  "inventory_lots",
  `EXISTS(SELECT 1 FROM stock_ledger WHERE ${scope} AND kind='receipt' AND source_id=NEW.purchase_item_id)`,
);
block(
  "posting_date",
  "BEFORE INSERT",
  "stock_ledger",
  `NEW.session_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM daily_sessions WHERE ${scope} AND id=NEW.session_id AND business_date=NEW.business_date)`,
);
block(
  "close_posting_mismatch",
  "BEFORE UPDATE",
  "daily_sessions",
  `NEW.status='closed' AND (
 EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 WHERE a.franchise_id=NEW.franchise_id AND a.session_id=NEW.id AND r.usable_qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.kind='return' AND l.source_id=r.id),0))
 OR EXISTS(SELECT 1 FROM wastage w WHERE w.franchise_id=NEW.franchise_id AND w.session_id=NEW.id AND w.qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=w.franchise_id AND l.kind='loss' AND l.source_id=w.id),0)))`,
);
save("0001_core", tables);
save("0002_indexes", indexes);
save("0003_integrity", guards);
save(
  "0004_reporting",
  Object.entries(views).map(([name, q]) => "CREATE VIEW " + name + " AS\n" + q),
);
writeFileSync(
  dir + "../rollback.local.sql",
  [
    ...Object.keys(views)
      .reverse()
      .map((n) => "DROP VIEW " + n),
    ...Object.keys(model)
      .reverse()
      .map((n) => "DROP TABLE " + n),
  ].join(sep) + ";\n",
);
