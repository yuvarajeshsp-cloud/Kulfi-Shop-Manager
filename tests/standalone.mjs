// Standalone (own Cloudflare account) mode: no platform identity header,
// first-run setup only with the private setup token.
import { sandbox } from "../scripts/sandbox.mjs";
import assert from "node:assert/strict";
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const { mf } = await sandbox({
  KULFI_AUTH_MODE: "standalone",
  KULFI_SETUP_TOKEN: token,
});
const device = crypto.randomUUID();
let cookie = "";
async function call(route, body = {}, status = 200, extra = {}) {
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": device,
      "x-kulfi": "1",
      cookie,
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
  if (set) cookie = set.split(";")[0];
  return result;
}
const setup = {
  business: "Test",
  name: "Owner",
  mobile: "9876543210",
  email: "test@example.invalid",
  password: crypto.randomUUID(),
  locale: "en-IN",
};
try {
  assert.equal((await call("session")).setup, true);
  assert.equal((await call("setup", setup, 403)).error, "setupLink");
  await call("setup", setup, 403, { "x-setup-token": "wrong" });
  await call("setup", setup, 200, { "x-setup-token": token });
  await call("setup", setup, 409, { "x-setup-token": token });
  await call(
    "login",
    { role: "owner", login: setup.mobile, secret: "nope-nope-nope" },
    401,
  );
  const user = await call("login", {
    role: "owner",
    login: setup.mobile,
    secret: setup.password,
  });
  assert.equal(user.user?.role ?? user.role, "owner");
  assert.equal((await call("session")).user.role, "owner");
  // The report period is saved with the account, so a new device gets it too.
  await call("savePrefs", { reportPeriod: { preset: "fortnight" } }, 400);
  await call("savePrefs", { reportPeriod: { preset: "month" } });
  assert.equal((await call("session")).user.prefs.reportPeriod.preset, "month");
  const fresh = await mf.dispatchFetch("https://kulfi.test/api/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": crypto.randomUUID(),
      "x-kulfi": "1",
    },
    body: JSON.stringify({
      role: "owner",
      login: setup.mobile,
      secret: setup.password,
    }),
  });
  assert.equal((await fresh.json()).user.prefs.reportPeriod.preset, "month");
  await call("savePrefs", {
    reportPeriod: { preset: "custom", range: ["2026-12-01", "2026-12-10"] },
  });
  assert.deepEqual((await call("session")).user.prefs.reportPeriod.range, [
    "2026-12-01",
    "2026-12-10",
  ]);
  // Switching back to a named period drops the old custom dates.
  await call("savePrefs", { reportPeriod: { preset: "week" } });
  assert.deepEqual((await call("session")).user.prefs.reportPeriod, {
    preset: "week",
  });
  console.log(
    "PASS standalone setup link, single owner, login and session, account preferences",
  );
} finally {
  await mf.dispose();
}
// Fail closed: with no sign-in mode the API refuses everything, including
// first-run setup and requests carrying a platform identity header.
{
  const open = await sandbox({ KULFI_AUTH_MODE: "" });
  try {
    for (const [route, headers] of [
      ["session", {}],
      ["setup", { "oai-authenticated-user-id": "attacker" }],
    ]) {
      const res = await open.mf.dispatchFetch(
        "https://kulfi.test/api/" + route,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            origin: "https://kulfi.test",
            "x-device": crypto.randomUUID(),
            "x-kulfi": "1",
            ...headers,
          },
          body: "{}",
        },
      );
      assert.equal(res.status, 503, route);
      assert.equal((await res.json()).error, "authConfig");
    }
    const health = await open.mf.dispatchFetch(
      "https://kulfi.test/health/auth",
    );
    assert.equal(health.status, 503);
    console.log("PASS missing sign-in mode refuses every request");
  } finally {
    await open.mf.dispose();
  }
}
