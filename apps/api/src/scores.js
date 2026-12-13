import { addDays, fromDate } from "./day.js";
import { prisma } from "./db.js";

// The rules of the game: what an entry in the daily challenge earns, and
// how days in a row are counted. Used by the challenge, the badges and the
// leaderboard.

// The points of an entry: 10, plus 2 for each day in a row before it, at
// most 10 more. Day 1: 10, day 2: 12... day 6 and after: 20. They are
// fixed when the entry is created.
export function entryPoints(streak) {
  return 10 + Math.min((streak - 1) * 2, 10);
}

// The streak: days in a row with an entry, up to today. While today has
// no entry yet, it still counts up to yesterday: it only breaks once a
// whole day has passed without one.
// days: the user's entry days, the newest first (see entryDays).
export function currentStreak(days, today) {
  let expected = days[0] === today ? today : addDays(today, -1);
  let streak = 0;
  for (const day of days) {
    if (day !== expected) {
      break;
    }
    streak += 1;
    expected = addDays(expected, -1);
  }
  return streak;
}

// The longest streak ever. days: the newest first, as above.
export function bestStreak(days) {
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    const follows = i > 0 && days[i] === addDays(days[i - 1], -1);
    run = follows ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

// The days a user entered, the newest first: "2026-11-12", "2026-11-11"...
// One entry per day at most, so a few hundred rows a year.
export async function entryDays(userId) {
  const entries = await prisma.challengeEntry.findMany({
    where: { userId },
    select: { day: true },
    orderBy: { day: "desc" },
  });
  return entries.map((entry) => fromDate(entry.day));
}
