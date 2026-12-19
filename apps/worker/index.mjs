import { handle, checkAuth } from "./auth.mjs";
import { runMonthly } from "./payroll.mjs";
import files from "kulfi-assets";
export default {
  // Nightly: post last month's monthly wages and incentives (idempotent).
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runMonthly(env.DB));
  },
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/")) return handle(request, env);
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    if (path === "/health/auth" && request.method === "GET") {
      let ok = false;
      try {
        await checkAuth(env);
        ok = true;
      } catch {}
      return Response.json(
        { status: ok ? "ok" : "unavailable" },
        { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (path === "/health") {
      let ok = false;
      try {
        const result = await env.DB.prepare("SELECT 1 AS connected").first();
        ok = result?.connected === 1;
      } catch {}
      return Response.json(
        {
          status: ok ? "ok" : "unavailable",
          database: ok ? "connected" : "unavailable",
        },
        { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const file = files[path === "/" ? "/index.html" : path];
    if (!file) return new Response(null, { status: 404 });
    const [mime, data] = file;
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": mime,
          "Cache-Control": "private, no-cache",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "same-origin",
          "Content-Security-Policy":
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
          "X-Frame-Options": "DENY",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          "Strict-Transport-Security": "max-age=31536000",
        },
      },
    );
  },
};
