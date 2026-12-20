// Runs the nightly job (monthly wages and incentives) on the local dev server.
// Needs `npm run dev` running. Never touches live.
const port = process.env.API_PORT || 3100;
const r = await fetch(
  `http://127.0.0.1:${port}/cdn-cgi/local/explorer/api/local/scheduled?worker=kulfi-franchise-manager`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cron: "0 19 * * *" }),
  },
).catch(() => null);
const j = await r?.json().catch(() => null);
if (!j?.success) {
  console.error("Could not run the nightly job. Is `npm run dev` running?", j?.errors ?? "");
  process.exit(1);
}
console.log("Nightly payroll job ran:", j.result.outcome);
