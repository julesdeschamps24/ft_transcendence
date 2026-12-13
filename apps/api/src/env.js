import { z } from "zod";
import { logger } from "./logger.js";

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Without it, Better Auth falls back to a public default secret
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  // Sign-in with GitHub, optional: both or neither. Empty means unset,
  // since docker compose passes an empty value when .env has none.
  GITHUB_CLIENT_ID: optionalText,
  GITHUB_CLIENT_SECRET: optionalText,
}).refine((env) => !env.GITHUB_CLIENT_ID === !env.GITHUB_CLIENT_SECRET, {
  path: ["GITHUB_CLIENT_SECRET"],
  message: "Set both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, or neither",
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
