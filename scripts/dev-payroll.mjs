// Runs the nightly job (monthly wages and incentives) on the local dev server.
// Needs `npm run dev` running. Never touches live.
const port = process.env.WEB_PORT || 5173;
const r = await fetch(`http://127.0.0.1:${port}/__dev/scheduled`, {
  method: "POST",
}).catch(() => null);
const j = await r?.json().catch(() => null);
if (!j?.ok) {
  console.error("Could not run the nightly job. Is `npm run dev` running?");
  process.exit(1);
}
console.log("Nightly payroll job ran:", j.outcome);
