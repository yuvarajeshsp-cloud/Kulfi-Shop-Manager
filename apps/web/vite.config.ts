import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { environment } from "../../packages/shared/index";
// @ts-expect-error plain JS dev tooling
import { devWorker } from "../../scripts/dev-worker.mjs";
export default defineConfig(({ mode }) => {
  const env = environment.parse({
    ...loadEnv(mode, process.cwd(), ""),
    ...process.env,
  });
  // One port for everything: in development the API runs inside this server.
  const server = {
    port: env.WEB_PORT,
    strictPort: true,
    host: "127.0.0.1",
  };
  return {
    server,
    preview: server,
    plugins: [
      devWorker(),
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
