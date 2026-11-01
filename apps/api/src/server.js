import app from "./app.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

const server = app.listen(env.PORT, (err) => {
  if (err) {
    logger.fatal({ err }, "API failed to start");
    process.exit(1);
  }
  logger.info({ port: env.PORT }, "API listening");
});

// Docker sends SIGTERM to stop the container, Ctrl+C sends SIGINT
function shutdown(signal) {
  logger.info({ signal }, "API shutting down");
  server.close((err) => {
    if (err) {
      logger.error({ err }, "API failed to shut down cleanly");
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
