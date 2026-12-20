// Wipes the LOCAL D1 database and rebuilds it from the migrations.
// Stop `npm run dev` / `npm run start:local` first. Never touches live.
import { rmSync } from "node:fs";
import { createConnection } from "node:net";
import { setup } from "./dev-setup.mjs";

const inUse = (port) =>
  new Promise((done) => {
    const s = createConnection({ port, host: "127.0.0.1" });
    s.on("connect", () => (s.destroy(), done(true)));
    s.on("error", () => done(false));
  });
for (const port of [Number(process.env.API_PORT || 3100), 8787])
  if (await inUse(port)) {
    console.error(`A local server is running on port ${port}. Stop it first (Ctrl+C), then reset.`);
    process.exit(1);
  }
rmSync(".wrangler/state/v3/d1", { recursive: true, force: true });
console.log("Local database wiped.");
setup();
console.log("Fresh local database ready. Start the app, then run npm run db:seed.");
