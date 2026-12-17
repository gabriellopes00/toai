import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import serveStatic from "@fastify/static";
import Fastify from "fastify";
import OpenAI from "openai";
import { AssistantError } from "./application/assistant/assistant-model.js";
import { AssistantService } from "./application/assistant/assistant-service.js";
import { BoardService } from "./application/board-service.js";
import { BoardError } from "./domain/board.js";
import { assistantRoutes } from "./http/assistant-routes.js";
import { boardRoutes } from "./http/board-routes.js";
import { openDatabase } from "./infrastructure/database.js";
import { KyselyBoardStore } from "./infrastructure/kysely-board-store.js";
import { migrate } from "./infrastructure/migrate.js";
import { OpenAIAssistant } from "./infrastructure/openai/openai-assistant.js";

const envPath = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(envPath)) loadEnvFile(envPath);
const databasePath = process.env.DATABASE_PATH ?? fileURLToPath(new URL("../../../data/workstream.sqlite", import.meta.url));
const webDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const app = Fastify({
  logger: process.argv.includes("--pretty-logs") ? {
    transport: {
      target: "pino-pretty",
      options: { translateTime: "SYS:standard", ignore: "pid,hostname" },
    },
  } : true,
  ajv: { customOptions: { removeAdditional: false } },
});
const db = openDatabase(databasePath === ":memory:" ? databasePath : resolve(databasePath));
app.addHook("onClose", () => db.destroy());

app.setErrorHandler((error, request, reply) => {
  if (error instanceof BoardError || error instanceof AssistantError) {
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
  const board = new BoardService(new KyselyBoardStore(db));
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const client = apiKey ? new OpenAI({ apiKey, maxRetries: 0, logger: app.log.child({ component: "openai" }) }) : undefined;
  const model = client && new OpenAIAssistant(client, process.env.OPENAI_MODEL?.trim() || "gpt-5.4-mini");
  await app.register(boardRoutes, { prefix: "/api", board });
  await app.register(assistantRoutes, { prefix: "/api", assistant: new AssistantService(board, model) });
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
