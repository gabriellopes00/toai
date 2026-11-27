import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import serveStatic from "@fastify/static";
import Fastify from "fastify";
import { BoardService } from "./application/board-service.js";
import { BoardError } from "./domain/board.js";
import { boardRoutes } from "./http/board-routes.js";
import { openDatabase } from "./infrastructure/database.js";
import { KyselyBoardStore } from "./infrastructure/kysely-board-store.js";
import { migrate } from "./infrastructure/migrate.js";

const databasePath = process.env.DATABASE_PATH ?? fileURLToPath(new URL("../../../data/workstream.sqlite", import.meta.url));
const webDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const app = Fastify({
  logger: true,
  ajv: { customOptions: { removeAdditional: false } },
});
const db = openDatabase(databasePath === ":memory:" ? databasePath : resolve(databasePath));
app.addHook("onClose", () => db.destroy());

app.setErrorHandler((error, request, reply) => {
  if (error instanceof BoardError) {
    return reply.code(error.status).send({ message: error.message });
  }
  if (error instanceof Error && "statusCode" in error &&
    typeof error.statusCode === "number" && error.statusCode < 500) {
    return reply.code(error.statusCode).send({ message: error.message });
  }

  request.log.error(error);
  return reply.code(500).send({ message: "Something went wrong. Try again." });
});

try {
  await migrate(db, process.env.SEED_DEMO !== "0");
  await app.register(boardRoutes, { prefix: "/api", board: new BoardService(new KyselyBoardStore(db)) });
  if (existsSync(resolve(webDist, "index.html"))) {
    await app.register(serveStatic, { root: webDist });
  }

  const shutdown = () => {
    void app.close().catch((error) => {
      app.log.error(error);
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  await app.listen({
    host: process.env.API_HOST ?? "127.0.0.1",
    port: Number(process.env.API_PORT ?? 3001),
  });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
