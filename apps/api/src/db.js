import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { env } from "./env.js";

// One client for the whole API: it keeps a pool of connections to Postgres
export const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: env.DATABASE_URL,
    // pg waits forever by default when the database does not answer:
    // to open a connection, then for the result of a query
    connectionTimeoutMillis: 5000,
    query_timeout: 5000,
  }),
});
