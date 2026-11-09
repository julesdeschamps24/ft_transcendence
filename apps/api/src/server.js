import app from "./app.js";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { createRealtime } from "./realtime.js";

const server = app.listen(env.PORT, (err) => {
  if (err) {
    logger.fatal({ err }, "API failed to start");
    process.exit(1);
  }
  logger.info({ port: env.PORT }, "API listening");
});
const io = createRealtime(server);

// Docker sends SIGTERM to stop the container, Ctrl+C sends SIGINT
function shutdown(signal) {
  logger.info({ signal }, "API shutting down");
  // Closes the sockets, then the HTTP server. server.close() alone would
  // wait for the open WebSockets, until Docker kills the API 10 s later.
  // The clients see a lost connection and reconnect once the API is back.
  io.close(async (err) => {
    if (err) {
      logger.error({ err }, "API failed to shut down cleanly");
      process.exit(1);
    }
    // Closes the connections to Postgres once no request is running
    try {
      await prisma.$disconnect();
    } catch (dbErr) {
      logger.error({ err: dbErr }, "API failed to close database connections");
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
