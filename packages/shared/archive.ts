// Business tables in a backup. Kiosk bills and incentives were added in
// format business-9; older business-8 files are read with them empty.
export const tables =
  "franchises users staff_profiles devices categories products product_price_history purchases purchase_items inventory_lots daily_sessions stock_allocations stock_returns wastage cash_settlements salary_transactions expenses stock_ledger audit_logs sync_logs sales_bills sales_bill_lines staff_incentives incentive_awards".split(
    " ",
  );
const added = [
  "sales_bills",
  "sales_bill_lines",
  "staff_incentives",
  "incentive_awards",
];
export const backupFormat = "business-9";
export type Snapshot = {
  format: string;
  at: string;
  franchise: string;
  tables: Record<string, Record<string, unknown>[]>;
};
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  if (pass.trim().length < 16) throw Error("invalid");
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function pack(data: Snapshot, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(pass, salt),
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return new Blob([salt, iv, encrypted]);
}
export async function unpack(file: Blob, pass: string, scope: string) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(16, 28) },
    await key(pass, bytes.slice(0, 16)),
    bytes.slice(28),
  );
  const data: Snapshot = JSON.parse(new TextDecoder().decode(plain));
  if (data?.format === "business-8" && data.tables)
    for (const k of added) data.tables[k] ??= [];
  if (
    !["business-8", backupFormat].includes(data.format) ||
    data.franchise !== scope ||
    data.tables.franchises.length !== 1 ||
    !tables.every(
      (k) =>
        Array.isArray(data.tables[k]) &&
        data.tables[k].every(
          (r) => r[k === "franchises" ? "id" : "franchise_id"] === scope,
        ),
    )
  )
    throw Error("invalid");
  return data;
}
