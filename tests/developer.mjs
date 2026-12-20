// Developer admin: one-time invite, owner-level access under its own name,
// developer tools, hidden from staff lists, and removable only by the owner.
import { sandbox } from "../scripts/sandbox.mjs";
import assert from "node:assert/strict";
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const devPass = "Platform-dev-pass-1";
const { db, mf } = await sandbox({
  KULFI_AUTH_MODE: "standalone",
  KULFI_SETUP_TOKEN: token,
  KULFI_DEV_EMAIL: "platform@example.invalid",
  KULFI_DEV_PASSWORD: devPass,
  KULFI_DEV_NAME: "Platform Dev",
});
const id = () => crypto.randomUUID();
const owner = { device: id(), cookie: "" },
  dev = { device: id(), cookie: "" },
  plat = { device: id(), cookie: "" };
async function call(who, route, body = {}, status = 200, extra = {}) {
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": who.device,
      "x-kulfi": "1",
      cookie: who.cookie,
      ...extra,
    },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(
    res.status,
    status,
    route + " " + res.status + " " + result.error,
  );
  const set = res.headers.get("set-cookie");
  if (set) who.cookie = set.split(";")[0];
  return result;
}
const sha = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
try {
  const setup = {
    business: "Test",
    name: "Owner",
    mobile: "9876543210",
    email: "owner@example.invalid",
    password: id(),
    locale: "en-IN",
  };
  await call(owner, "setup", setup, 200, { "x-setup-token": token });
  await call(owner, "login", {
    role: "owner",
    login: setup.mobile,
    secret: setup.password,
  });
  const f = (
    await db.prepare("SELECT franchise_id f FROM auth_installation").first()
  ).f;
  const invite = id().replaceAll("-", "") + id().replaceAll("-", "");
  await db
    .prepare(
      "INSERT INTO developer_invites(token_hash,franchise_id,expires_ms) VALUES(?,?,?)",
    )
    .bind(await sha(invite), f, Date.now() + 3600000)
    .run();
  const me = {
    name: "Developer",
    email: "dev@example.invalid",
    password: id(),
  };
  await call(dev, "developerSetup", { ...me, token: "x".repeat(40) }, 403);
  await call(
    dev,
    "developerSetup",
    { ...me, email: setup.email, token: invite },
    409,
  );
  await call(dev, "developerSetup", { ...me, token: invite });
  await call(
    dev,
    "developerSetup",
    { ...me, email: "b@example.invalid", token: invite },
    403,
  ); // used
  const signedIn = await call(dev, "login", {
    role: "owner",
    login: me.email,
    secret: me.password,
  });
  assert.equal(signedIn.user.developer, true);
  assert.equal((await call(dev, "session")).user.developer, true);
  assert.equal((await call(owner, "session")).user.developer, undefined);
  // Owner-level actions work and are recorded under the developer.
  const { id: cat } = await call(dev, "category", { name: "Kulfi" });
  const audit = await db
    .prepare(
      "SELECT u.name FROM audit_logs a JOIN users u ON u.id=a.created_by WHERE a.entity_id=?",
    )
    .bind(cat)
    .first();
  assert.equal(audit.name, "Developer");
  // Developer tools are for developers only.
  const info = await call(dev, "devInfo");
  assert.equal(info.counts.categories, 1);
  await call(owner, "devInfo", {}, 403);
  // Never a seller or staff member.
  assert.ok(
    !(await call(owner, "team")).people.some((p) => p.name === "Developer"),
  );
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  assert.ok(
    !(await call(owner, "issueOptions", { date: today })).staff.some(
      (s) => s.name === "Developer",
    ),
  );
  // The owner sees and removes developer access; the developer cannot.
  const list = await call(owner, "developers");
  assert.equal(list.length, 1);
  await call(dev, "revokeDeveloper", { id: list[0].id }, 403);
  await call(owner, "revokeDeveloper", { id: list[0].id });
  await call(dev, "session", {}, 200).then((r) =>
    assert.equal(r.user, undefined),
  );
  await call(
    dev,
    "login",
    { role: "owner", login: me.email, secret: me.password },
    401,
  );
  await assert.rejects(() => db.prepare("DELETE FROM developers").run());

  // Platform developer login (KULFI_DEV_*): on by default, self-creating.
  await call(
    plat,
    "login",
    {
      role: "owner",
      login: "platform@example.invalid",
      secret: "wrong-pass-00",
    },
    401,
  );
  const first = await call(plat, "login", {
    role: "owner",
    login: "PLATFORM@example.invalid",
    secret: devPass,
  });
  assert.equal(first.user.developer, true);
  assert.equal(first.user.name, "Platform Dev");
  // Second sign-in reuses the same account (not recreated).
  await call(plat, "login", {
    role: "owner",
    login: "platform@example.invalid",
    secret: devPass,
  });
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM users WHERE email='platform@example.invalid'",
        )
        .first()
    ).n,
    1,
  );
  // The owner can remove it, and it is not recreated on next sign-in.
  const pid = (await call(owner, "developers")).find(
    (d) => d.email === "platform@example.invalid",
  ).id;
  await call(owner, "revokeDeveloper", { id: pid });
  await call(
    plat,
    "login",
    { role: "owner", login: "platform@example.invalid", secret: devPass },
    401,
  );
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM users WHERE email='platform@example.invalid'",
        )
        .first()
    ).n,
    1,
  );
  console.log(
    "PASS developer admin: one-time invite, owner access under own name, tools, hidden from staff, owner removes",
  );
} finally {
  await mf.dispose();
}
