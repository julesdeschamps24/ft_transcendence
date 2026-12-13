import express from "express";
import { z } from "zod";
import { awardBadgesAfter } from "./badges.js";
import { publicUser } from "./boards.js";
import { dayEnd, dayOf, fromDate, toDate } from "./day.js";
import { prisma } from "./db.js";
import { THEMES } from "./themes.js";
import { drawingJson } from "./drawings.js";
import { currentStreak, entryDays, entryPoints } from "./scores.js";
import { validateBody } from "./validate.js";

// The daily challenge. Mounted behind requireAuth: req.user is always set.
// Each day in France has a theme. Everyone may enter it once, with a
// drawing they published in the gallery that same day.
export const challengesRouter = express.Router();

// One theme per day, in the order of THEMES, then from the start again.
// Adding themes is safe: a day that has already come keeps its theme,
// stored in DailyChallenge. FIRST_DAY gets the first theme.
const FIRST_DAY = "2026-01-01";
const DAY_MS = 24 * 60 * 60 * 1000;

function themeOf(day) {
  const days = Math.round((toDate(day) - toDate(FIRST_DAY)) / DAY_MS);
  // The double % keeps the index positive for days before FIRST_DAY
  return THEMES[((days % THEMES.length) + THEMES.length) % THEMES.length];
}

// A day's challenge, written the first time someone asks for it. Two first
// requests at the same moment: the second insert finds the row already
// there (P2002, unique constraint) and reads it.
async function challengeOf(day) {
  const where = { day: toDate(day) };
  const found = await prisma.dailyChallenge.findUnique({ where });
  if (found) {
    return found;
  }
  try {
    return await prisma.dailyChallenge.create({
      data: { ...where, theme: themeOf(day) },
    });
  } catch (err) {
    if (err.code !== "P2002") {
      throw err;
    }
    return prisma.dailyChallenge.findUnique({ where });
  }
}

// The entry's drawing with its author and its votes, as the gallery sends it
function withDrawing(userId) {
  return {
    drawing: {
      include: {
        author: publicUser,
        _count: { select: { votes: true } },
        votes: { where: { userId }, select: { userId: true } },
      },
    },
  };
}

// What the front gets: the day as "2026-11-12", and the drawing with the
// address of its image
function entryJson(entry, userId) {
  return {
    id: entry.id,
    day: fromDate(entry.day),
    points: entry.points,
    createdAt: entry.createdAt,
    drawing: drawingJson(entry.drawing, userId),
  };
}

// How many of the day's entries the page shows, the newest first
const SHOWN_ENTRIES = 24;

// Today's challenge: its theme and when it ends, the latest entries, mine,
// my streak, and the points my entry earns (or would earn now)
challengesRouter.get("/today", async (req, res) => {
  const today = dayOf();
  const day = toDate(today);
  const [challenge, entries, total, myEntry, days] = await Promise.all([
    challengeOf(today),
    prisma.challengeEntry.findMany({
      where: { day },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: SHOWN_ENTRIES,
      include: withDrawing(req.user.id),
    }),
    prisma.challengeEntry.count({ where: { day } }),
    prisma.challengeEntry.findUnique({
      where: { userId_day: { userId: req.user.id, day } },
      include: withDrawing(req.user.id),
    }),
    entryDays(req.user.id),
  ]);
  const streak = currentStreak(days, today);
  res.json({
    challenge: { day: today, theme: challenge.theme, endsAt: dayEnd(today) },
    myEntry: myEntry && entryJson(myEntry, req.user.id),
    myStreak: streak,
    myPoints: myEntry ? myEntry.points : entryPoints(streak + 1),
    entries: entries.map((entry) => entryJson(entry, req.user.id)),
    total,
  });
});

const entryBody = z.object({
  drawingId: z.uuid(),
});

// Enters one of my drawings in the day's challenge. :day is the day the
// page shows ("2026-11-12"): a page left open past midnight gets an error,
// not the next day's challenge with another theme.
challengesRouter.post(
  "/:day/entries",
  validateBody(entryBody),
  async (req, res) => {
    const today = dayOf();
    if (req.params.day !== today) {
      return res.status(409).json({ error: "CHALLENGE_CLOSED" });
    }
    const drawing = await prisma.drawing.findUnique({
      where: { id: req.body.drawingId },
      select: { authorId: true, createdAt: true, published: true },
    });
    // A multiplayer drawing stays hidden until its round is published
    if (!drawing || !drawing.published) {
      return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
    }
    if (drawing.authorId !== req.user.id) {
      return res.status(403).json({ error: "NOT_AUTHOR" });
    }
    // Otherwise old drawings could fill a streak in a few clicks
    if (dayOf(drawing.createdAt) !== today) {
      return res.status(400).json({ error: "DRAWING_NOT_TODAY" });
    }
    await challengeOf(today);
    // Today's entry adds one day to the streak that ended yesterday
    const streak = currentStreak(await entryDays(req.user.id), today) + 1;
    let entry;
    try {
      entry = await prisma.challengeEntry.create({
        data: {
          day: toDate(today),
          userId: req.user.id,
          drawingId: req.body.drawingId,
          points: entryPoints(streak),
        },
        include: withDrawing(req.user.id),
      });
    } catch (err) {
      // P2002: an entry today already, maybe sent from another tab
      if (err.code === "P2002") {
        return res.status(409).json({ error: "ALREADY_ENTERED" });
      }
      // P2003: the drawing was deleted in the meantime
      if (err.code === "P2003") {
        return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
      }
      throw err;
    }
    const newBadges = await awardBadgesAfter(req);
    res.status(201).json({
      entry: entryJson(entry, req.user.id),
      streak,
      newBadges,
    });
  },
);
