import app from "./app.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

app.listen(env.PORT, (err) => {
  if (err) {
    logger.fatal({ err }, "API failed to start");
    process.exit(1);
  }
  logger.info({ port: env.PORT }, "API listening");
});
