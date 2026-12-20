// Disposable loopback-only simulator for QA. Never bundled or hosted.
import { createServer } from "node:http";
import { sandbox } from "./sandbox.mjs";
const { mf } = await sandbox();
const index = process.argv.indexOf("--port");
const port = Number(
  index > 0 ? process.argv[index + 1] : process.env.PORT || 5173,
);
createServer(async (req, res) => {
  try {
    const data = [];
    for await (const chunk of req) data.push(chunk);
    const headers = new Headers();
    for (const key of [
      "content-type",
      "cookie",
      "x-kulfi",
      "x-device",
      "origin",
    ])
      if (req.headers[key]) headers.set(key, req.headers[key]);
    headers.set("oai-authenticated-user-id", "disposable-test-only");
    const base = req.headers.origin || "http://127.0.0.1:" + port;
    const result = await mf.dispatchFetch(base + req.url, {
      method: req.method,
      headers,
      body: req.method === "POST" ? Buffer.concat(data) : undefined,
    });
    res.writeHead(result.status, Object.fromEntries(result.headers.entries()));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Local: http://127.0.0.1:" + port + "/"),
);
