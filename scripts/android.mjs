// Builds the Android app: npm run android (release APK) or npm run android -- --test
// (debug build that opens KULFI_APP_URL, default https://localhost:4180).
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
const test = process.argv.includes("--test");
const url = test
  ? process.env.KULFI_APP_URL || "https://localhost:4180"
  : "https://app.kulfishop.workers.dev";
const mobile = path.resolve("apps/mobile"),
  android = path.join(mobile, "android");
const env = {
  ...process.env,
  KULFI_APP_URL: url,
  ANDROID_HOME:
    process.env.ANDROID_HOME || path.join(homedir(), "Library/Android/sdk"),
};
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, env, stdio: "inherit" });

// Shown only when the app is opened without internet before its first visit.
const lines = ["en", "ta", "te", "kn", "ml"].map((l) => {
  const t = JSON.parse(
    readFileSync(`apps/web/src/locales/${l}-IN.json`, "utf8"),
  );
  return `<p lang="${l}">${t.needOnline}</p>`;
});
const page = (body) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kulfi</title><style>body{font:17px/1.5 sans-serif;display:grid;place-content:center;min-height:90vh;margin:0;padding:24px;text-align:center;color:#17322e;background:#f6f9f8}img{width:88px;margin:0 auto 16px}p{margin:6px 0}button{font-size:28px;margin:20px auto 0;width:64px;height:64px;border:0;border-radius:50%;background:#08695e;color:#fff}</style></head><body>${body}</body></html>`;
mkdirSync(path.join(mobile, "www"), { recursive: true });
copyFileSync("apps/web/public/mark.svg", path.join(mobile, "www/mark.svg"));
writeFileSync(path.join(mobile, "www/index.html"), page(""));
writeFileSync(
  path.join(mobile, "www/offline.html"),
  page(
    `<img src="mark.svg" alt="Kulfi">${lines.join("")}<button aria-label="Retry" onclick="go()">&#8635;</button><script>function go(){location.replace(${JSON.stringify(url)})}addEventListener("online",go)</script>`,
  ),
);

if (!test && !existsSync(path.join(android, "keystore.properties"))) {
  // Every update must be signed with this same key. Both files are git-ignored.
  const password = randomBytes(24).toString("hex");
  if (existsSync(path.join(android, "release.jks")))
    throw Error("release.jks exists but keystore.properties is missing");
  execFileSync(
    "keytool",
    [
      ...["-genkeypair", "-keystore", "release.jks", "-alias", "kulfi"],
      ...["-keyalg", "RSA", "-keysize", "3072", "-validity", "10950"],
      ...["-dname", "CN=Kulfi", "-storepass:env", "KEY_PASSWORD"],
    ],
    { cwd: android, env: { ...env, KEY_PASSWORD: password }, stdio: "inherit" },
  );
  writeFileSync(
    path.join(android, "keystore.properties"),
    `storeFile=release.jks\nstorePassword=${password}\nkeyAlias=kulfi\nkeyPassword=${password}\n`,
  );
  chmodSync(path.join(android, "keystore.properties"), 0o600);
  chmodSync(path.join(android, "release.jks"), 0o600);
  console.log("Created the signing key. Back up both files.");
}
const cert = path.join(android, "app/src/debug/res/raw/test_ca.pem");
if (test && !existsSync(cert)) {
  // Android keeps the sign-in cookie only over https, so the test shop needs a
  // certificate. Only the debug build trusts it; key and certificate are ignored by git.
  mkdirSync(path.dirname(cert), { recursive: true });
  run("openssl", [
    ...["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "365"],
    ...["-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"],
    ...["-keyout", path.join(mobile, "test-shop.key"), "-out", cert],
  ]);
}
run("npx", ["cap", "sync", "android"], mobile);
run("./gradlew", [test ? "assembleDebug" : "assembleRelease", "-q"], android);
const type = test ? "debug" : "release";
const built = path.join(
  android,
  `app/build/outputs/apk/${type}/app-${type}.apk`,
);
mkdirSync("dist", { recursive: true });
const out = `dist/Kulfi${test ? "-test" : ""}.apk`;
copyFileSync(built, out);
console.log(out);
