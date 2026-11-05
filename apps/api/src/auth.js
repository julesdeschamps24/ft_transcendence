import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { username } from "better-auth/plugins/username";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  // Address of the site as the browser sees it
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // Unique username: 3 to 30 letters, digits, _ or .
  plugins: [username()],
  // Better Auth messages go through pino, like the rest of the API.
  // pino only prints the stack of an error passed as err.
  logger: {
    log: (level, message, ...args) => {
      const [first] = args;
      logger[level](
        first instanceof Error ? { err: first } : { args },
        message,
      );
    },
  },
});
