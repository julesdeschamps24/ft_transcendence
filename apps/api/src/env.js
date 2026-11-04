import { z } from "zod";
import { logger } from "./logger.js";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  logger.fatal(
    { errors: z.flattenError(result.error).fieldErrors },
    "Invalid environment variables",
  );
  process.exit(1);
}

export const env = result.data;
