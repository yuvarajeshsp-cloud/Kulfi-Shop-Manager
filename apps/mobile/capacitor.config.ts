import type { CapacitorConfig } from "@capacitor/cli";
// The app opens the hosted site, so a normal deploy also updates the phones.
// KULFI_APP_URL points a debug build at a disposable test shop.
const config: CapacitorConfig = {
  appId: "com.rajesh.kulfi",
  appName: "Kulfi",
  webDir: "www",
  server: {
    url: process.env.KULFI_APP_URL || "https://app.kulfishop.workers.dev",
    errorPath: "offline.html",
  },
  android: {
    // The site's own service worker handles offline use.
    resolveServiceWorkerRequests: false,
  },
};
export default config;
