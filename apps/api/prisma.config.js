import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// Same .env as the API. Docker passes the variables directly, without a file.
const envFile = new URL("../../.env", import.meta.url);
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Fails right away if DATABASE_URL is missing
    url: env("DATABASE_URL"),
  },
});
