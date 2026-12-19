import { buildApi } from "./app.ts";
import { environment } from "../../packages/shared/index.ts";
const { API_PORT: port } = environment.parse(process.env);
await buildApi().listen({ port, host: "127.0.0.1" });
