// Wake authenticated app tabs. Never transfer credentials or business payloads to the worker.
self.addEventListener("sync", (event) => {
  if (event.tag !== "kulfi-outbox") return;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clients) => {
        if (!clients.length) throw Error("No authenticated app window");
        for (const client of clients) client.postMessage("kulfi-sync");
      }),
  );
});
