import { dayOf } from "./day.js";
import { prisma } from "./db.js";
import { bestStreak, currentStreak, entryDays } from "./scores.js";

// The badges. Each one counts something and unlocks at a target: drawings
// published in the gallery, entries in the daily challenge, or days in a
// row. Unlocked once, kept for good: deleting drawings later takes nothing
// back. Their names and descriptions, in French, are in the front
// (apps/web/src/lib/badges.js).
export const BADGES = [
  { key: "first_drawing", counts: "drawings", target: 1 },
  { key: "drawings_10", counts: "drawings", target: 10 },
  { key: "first_challenge", counts: "entries", target: 1 },
  { key: "challenges_10", counts: "entries", target: 10 },
  { key: "streak_3", counts: "streak", target: 3 },
  { key: "streak_7", counts: "streak", target: 7 },
];

// Everything the badges and the progress page count, for one user
export async function userStats(userId) {
  const [drawings, days, sum] = await Promise.all([
    // Only the gallery's: a multiplayer drawing counts once its round is
    // published
    prisma.drawing.count({ where: { authorId: userId, published: true } }),
    entryDays(userId),
    prisma.challengeEntry.aggregate({
      where: { userId },
      _sum: { points: true },
    }),
  ]);
  return {
    // null when there is no entry at all
    points: sum._sum.points ?? 0,
    drawings,
    entries: days.length,
    currentStreak: currentStreak(days, dayOf()),
    bestStreak: bestStreak(days),
  };
}

// Where a user stands on a badge. For a streak, the progress bar shows the
// current streak, but the badge unlocks on the best one: a streak that has
// broken since still earned it.
function standing(badge, stats) {
  if (badge.counts === "streak") {
    return {
      current: stats.currentStreak,
      reached: stats.bestStreak >= badge.target,
    };
  }
  const current = stats[badge.counts];
  return { current, reached: current >= badge.target };
}

async function ownedBadges(userId) {
  const rows = await prisma.userBadge.findMany({ where: { userId } });
  return new Map(rows.map((row) => [row.badge, row.unlockedAt]));
}

// Gives the user every badge they have reached and do not have yet. Called
// after each action that can earn one. Returns the keys of the new ones,
// for the front to celebrate.
export async function awardBadges(userId, stats) {
  const [current, owned] = await Promise.all([
    stats ?? userStats(userId),
    ownedBadges(userId),
  ]);
  const earned = BADGES.filter(
    (badge) => !owned.has(badge.key) && standing(badge, current).reached,
  );
  if (earned.length > 0) {
    // Another request may give the same badge at the same moment: the
    // database keeps one row, the other is skipped without an error
    await prisma.userBadge.createMany({
      data: earned.map((badge) => ({ userId, badge: badge.key })),
      skipDuplicates: true,
    });
  }
  return earned.map((badge) => badge.key);
}

// Every badge, with how far the user is and when they unlocked it (null
// while locked). current never goes past the target: 10 of 10, not 14.
export async function badgeProgress(userId, stats) {
  const owned = await ownedBadges(userId);
  return BADGES.map((badge) => ({
    key: badge.key,
    target: badge.target,
    current: Math.min(standing(badge, stats).current, badge.target),
    unlockedAt: owned.get(badge.key) ?? null,
  }));
}

// awardBadges, once an action has already succeeded (a drawing published,
// an entry made). If giving badges fails, the action is still done: the
// answer stays a success with no new badge, the error goes to the logs, and
// the progress page gives the badges later.
export async function awardBadgesAfter(req) {
  try {
    return await awardBadges(req.user.id);
  } catch (err) {
    req.log.error({ err }, "Giving badges failed");
    return [];
  }
}
