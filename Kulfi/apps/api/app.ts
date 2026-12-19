import Fastify from "fastify";
import { health } from "../../packages/shared/index.ts";
export function buildApi() {
  const api = Fastify();
  api.get("/health", async (_, reply) => {
    reply.header("Cache-Control", "no-store");
    return health.parse({ status: "ok" });
  });
  api.setNotFoundHandler((_, reply) =>
    reply.code(404).send({ code: "NOT_FOUND" }),
  );
  api.setErrorHandler((_, request, reply) => {
    request.log.error("Request failed");
    reply.code(500).send({ code: "INTERNAL" });
  });
  return api;
}
