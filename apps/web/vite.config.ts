import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { environment } from "../../packages/shared/index";
export default defineConfig(({ mode }) => {
  const env = environment.parse({
    ...loadEnv(mode, process.cwd(), ""),
    ...process.env,
  });
  const target = "http://127.0.0.1:" + env.API_PORT;
  // The API only accepts same-origin calls, so the dev proxy presents its own
  // origin; cookies stay on 127.0.0.1 because they ignore the port.
  const api = {
    target,
    configure: (proxy: {
      on: (
        event: "proxyReq",
        fn: (req: { setHeader: (k: string, v: string) => void }) => void,
      ) => void;
    }) =>
      proxy.on("proxyReq", (req) => {
        req.setHeader("origin", target);
        req.setHeader("host", "127.0.0.1:" + env.API_PORT);
      }),
  };
  const server = {
    port: env.WEB_PORT,
    strictPort: true,
    host: "127.0.0.1",
    proxy: { "/api": api, "/health": api },
  };
  return {
    server,
    preview: server,
    plugins: [
      react(),
      tailwind(),
      VitePWA({
        registerType: "prompt",
        manifest: {
          name: "Kulfi Franchise Management",
          short_name: "Kulfi",
          start_url: "/",
          display: "standalone",
          theme_color: "#08695e",
          background_color: "#f6f9f8",
          icons: [192, 512].map((n) => ({
            src: "/icon" + n + ".png",
            sizes: n + "x" + n,
            type: "image/png",
          })),
        },
        workbox: {
          importScripts: ["/sync-wakeup.js"],
          globPatterns: ["**/*.{js,css,html,woff2,gif,png,svg}"],
          navigateFallbackDenylist: [/^\/health/, /^\/api/],
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
        },
      }),
    ],
  };
});
