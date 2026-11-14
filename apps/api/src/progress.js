import express from "express";
import { awardBadges, badgeProgress, userStats } from "./badges.js";

// The signed-in user's progress: points, streaks and badges. Mounted
// behind requireAuth on /api/me/progress: req.user is always set.
export const progressRouter = express.Router();

progressRouter.get("/", async (req, res) => {
  const stats = await userStats(req.user.id);
  // Also gives the badges reached before they existed: drawings published
  // before the badges came, for instance
  const newBadges = await awardBadges(req.user.id, stats);
  const badges = await badgeProgress(req.user.id, stats);
  res.json({ ...stats, badges, newBadges });
});
