import express from "express";
import { awardBadges, badgeProgress, userStats } from "./badges.js";
import { rankOf } from "./leaderboard.js";

// The signed-in user's progress: points, rank, streaks and badges. Mounted
// behind requireAuth on /api/me/progress: req.user is always set.
export const progressRouter = express.Router();

progressRouter.get("/", async (req, res) => {
  const stats = await userStats(req.user.id);
  // Also gives the badges reached before they existed: drawings published
  // before the badges came, for instance
  const newBadges = await awardBadges(req.user.id, stats);
  const [badges, ranking] = await Promise.all([
    badgeProgress(req.user.id, stats),
    rankOf(req.user.id),
  ]);
  // rank: null before the first entry
  res.json({ ...stats, rank: ranking?.rank ?? null, badges, newBadges });
});
