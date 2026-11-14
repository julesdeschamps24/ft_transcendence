import express from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "./db.js";

// The leaderboard: everyone who has points, the most first. Mounted behind
// requireAuth on /api/leaderboard: req.user is always set.
export const leaderboardRouter = express.Router();

// Each user's points, entries and rank, from the daily challenge entries.
// RANK() gives equal points the same rank and skips the next ones:
// 1, 2, 2, 4. A user with no entry is not in it. ::int turns the bigint
// Postgres gives for sums and counts into a plain number.
// Every total is computed again at each request: quick enough for a few
// thousand entries.
const RANKING = Prisma.sql`
  SELECT "userId",
         SUM("points")::int AS points,
         COUNT(*)::int AS entries,
         RANK() OVER (ORDER BY SUM("points") DESC)::int AS rank
  FROM "ChallengeEntry"
  GROUP BY "userId"`;

// A user's rank, points and entries, or null before their first entry
export async function rankOf(userId) {
  const rows = await prisma.$queryRaw`
    SELECT rank, points, entries
    FROM (${RANKING}) AS ranking
    WHERE "userId" = ${userId}`;
  return rows[0] ?? null;
}

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// The top of the leaderboard, and my own line (I may be further down).
// Equal ranks are listed by username: the order never changes.
leaderboardRouter.get("/", async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  // $queryRaw sends the values apart from the SQL: no injection possible
  const [rows, me] = await Promise.all([
    prisma.$queryRaw`
      SELECT ranking.rank, ranking.points, ranking.entries,
             u.id, u.username, u."displayUsername", u.image
      FROM (${RANKING}) AS ranking
      JOIN "User" AS u ON u.id = ranking."userId"
      ORDER BY ranking.rank, u.username
      LIMIT ${parsed.data.limit}`,
    rankOf(req.user.id),
  ]);
  res.json({
    leaderboard: rows.map(({ rank, points, entries, ...user }) => ({
      rank,
      points,
      entries,
      user,
    })),
    me,
  });
});
