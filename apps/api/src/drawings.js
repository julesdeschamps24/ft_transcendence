import { randomUUID } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.ts";
import { awardBadges, awardBadgesAfter } from "./badges.js";
import { publicUser } from "./boards.js";
import { prisma } from "./db.js";
import {
  deleteFile,
  detectFileType,
  filePath,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  saveFile,
} from "./storage.js";
import { readUpload } from "./upload.js";
import { validateBody } from "./validate.js";

// The gallery. Mounted behind requireAuth: req.user is always set.
// Every signed-in user sees every drawing; only its author deletes it.
export const drawingsRouter = express.Router();

// What the front gets: the author without email, and where to load the image
export function drawingJson(drawing, userId) {
  const { _count, votes, ...publicDrawing } = drawing;
  return {
    ...publicDrawing,
    imageUrl: `/api/drawings/${drawing.id}/image`,
    voteCount: _count?.votes ?? 0,
    hasVoted: Boolean(userId && votes?.length),
  };
}

// The drawing with this id, or null. An id that is not a uuid cannot
// exist: no need to ask the database.
function findDrawing(id, query = {}) {
  if (!z.uuid().safeParse(id).success) {
    return null;
  }
  const { where, ...options } = query;
  return prisma.drawing.findUnique({ ...options, where: { id, ...where } });
}

// Keeps the disk from filling up: 20 drawing uploads per user per hour.
// Refused uploads do not count.
const publishLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  skipFailedRequests: true,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_UPLOADS" },
});

// One image (5 MB at most), a title and maybe a board id
const readImage = readUpload({
  field: "image",
  maxBytes: MAX_IMAGE_BYTES,
  fields: 2,
});

const publishBody = z.object({
  title: z.string().trim().min(1).max(100),
  // The board it was drawn on, if any: the publisher must be a member
  boardId: z.uuid().optional(),
});

// Publishes an image: drawn on a board (the front sends the canvas as PNG)
// or imported from a file. multipart/form-data: image, title, boardId.
drawingsRouter.post(
  "/",
  publishLimiter,
  readImage,
  validateBody(publishBody),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        fields: { image: ["Image is required"] },
      });
    }
    // The gallery only takes images: no PDF here
    const mimeType = detectFileType(req.file.buffer);
    if (!IMAGE_TYPES.includes(mimeType)) {
      return res.status(415).json({ error: "UNSUPPORTED_FILE_TYPE" });
    }
    const { title, boardId } = req.body;
    if (boardId) {
      const membership = await prisma.boardMember.findUnique({
        where: { boardId_userId: { boardId, userId: req.user.id } },
      });
      // Same answer as the board routes for someone outside
      if (!membership) {
        return res.status(404).json({ error: "BOARD_NOT_FOUND" });
      }
    }
    const id = randomUUID();
    await saveFile(id, req.file.buffer);
    let drawing;
    try {
      drawing = await prisma.drawing.create({
        data: {
          id,
          title,
          authorId: req.user.id,
          boardId,
          mimeType,
          size: req.file.size,
        },
        include: { author: publicUser },
      });
    } catch (err) {
      // Without its row, the file would stay on disk forever
      await deleteFile(id).catch((cleanupErr) => {
        req.log.error(
          { err: cleanupErr, drawingId: id },
          "Removing an orphan image failed",
        );
      });
      throw err;
    }
    // Publishing can unlock a badge: the front shows the new ones
    const newBadges = await awardBadgesAfter(req);
    res.status(201).json({
      drawing: drawingJson(drawing, req.user.id),
      newBadges,
    });
  },
);

const submissionBody = z.object({
  title: z.string().trim().min(1).max(100),
});

drawingsRouter.post(
  "/rounds/:boardId/submission",
  publishLimiter,
  readImage,
  validateBody(submissionBody),
  async (req, res) => {
    const board = await prisma.board.findFirst({
      where: {
        id: req.params.boardId,
        members: { some: { userId: req.user.id } },
      },
      select: { id: true, startedAt: true, participants: true },
    });
    if (!board) return res.status(404).json({ error: "BOARD_NOT_FOUND" });
    if (!board.startedAt || !board.participants.includes(req.user.id)) {
      return res.status(403).json({ error: "NOT_A_GAME_PARTICIPANT" });
    }
    if (!req.file) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        fields: { image: ["Image is required"] },
      });
    }
    const mimeType = detectFileType(req.file.buffer);
    if (!IMAGE_TYPES.includes(mimeType)) {
      return res.status(415).json({ error: "UNSUPPORTED_FILE_TYPE" });
    }
    const id = randomUUID();
    await saveFile(id, req.file.buffer);
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Board" WHERE "id" = ${board.id} FOR UPDATE`;
        const previousSubmission = await tx.drawing.findFirst({
          where: { boardId: board.id, authorId: req.user.id, gameSubmission: true },
          select: { id: true, published: true },
        });
        if (previousSubmission) {
          return { error: previousSubmission.published ? "ALREADY_PUBLISHED" : "ALREADY_SUBMITTED" };
        }
        const drawing = await tx.drawing.create({
          data: {
            id,
            title: req.body.title,
            authorId: req.user.id,
            boardId: board.id,
            mimeType,
            size: req.file.size,
            published: false,
            gameSubmission: true,
          },
          include: { author: publicUser },
        });
        return { drawing };
      });
      if (result.error) {
        await deleteFile(id);
        return res.status(409).json({ error: result.error });
      }
      return res.status(201).json({ submission: drawingJson(result.drawing, req.user.id) });
    } catch (err) {
      await deleteFile(id).catch((cleanupErr) => {
        req.log.error({ err: cleanupErr, drawingId: id }, "Removing an orphan image failed");
      });
      throw err;
    }
  },
);

drawingsRouter.get("/rounds/:boardId/submissions", async (req, res) => {
  const board = await prisma.board.findFirst({
    where: {
      id: req.params.boardId,
      members: { some: { userId: req.user.id } },
    },
    select: { id: true, startedAt: true, participants: true, theme: true },
  });
  if (!board) return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  if (!board.startedAt) return res.status(409).json({ error: "GAME_NOT_STARTED" });
  if (!board.participants.includes(req.user.id)) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  const [submissions, votes] = await Promise.all([
    prisma.drawing.findMany({
      where: {
        boardId: board.id,
        gameSubmission: true,
        authorId: { in: board.participants },
      },
      include: { author: publicUser },
      orderBy: { createdAt: "asc" },
    }),
    prisma.roundVote.findMany({
      where: { boardId: board.id },
      select: { voterId: true, drawingId: true },
    }),
  ]);
  const voteCounts = new Map();
  for (const vote of votes) {
    voteCounts.set(vote.drawingId, (voteCounts.get(vote.drawingId) ?? 0) + 1);
  }
  // Once every participant has voted: the drawings with the most votes,
  // several on a tie. Only participants can vote, once each.
  let winners = [];
  if (votes.length === board.participants.length) {
    const most = Math.max(...voteCounts.values());
    winners = submissions
      .filter((submission) => voteCounts.get(submission.id) === most)
      .map((submission) => submission.id);
  }
  res.json({
    participants: board.participants,
    theme: board.theme,
    mySubmission: submissions.some((submission) => submission.authorId === req.user.id),
    // Here voteCount counts the round votes, not the gallery ones
    submissions: submissions.map((submission) => ({
      ...drawingJson(submission, req.user.id),
      voteCount: voteCounts.get(submission.id) ?? 0,
    })),
    published: submissions.length === board.participants.length
      && submissions.every((submission) => submission.published),
    myVote: votes.find((vote) => vote.voterId === req.user.id)?.drawingId ?? null,
    winners,
  });
});

const roundVoteBody = z.object({ drawingId: z.uuid() });

// The end of a round: once every participant has sent a drawing, each one
// votes for a drawing that is not theirs. One vote, final.
drawingsRouter.post(
  "/rounds/:boardId/votes",
  validateBody(roundVoteBody),
  async (req, res) => {
    const board = await prisma.board.findFirst({
      where: {
        id: req.params.boardId,
        members: { some: { userId: req.user.id } },
      },
      select: { id: true, startedAt: true, participants: true },
    });
    if (!board) return res.status(404).json({ error: "BOARD_NOT_FOUND" });
    if (!board.startedAt || !board.participants.includes(req.user.id)) {
      return res.status(403).json({ error: "NOT_A_GAME_PARTICIPANT" });
    }
    const submissions = await prisma.drawing.findMany({
      where: {
        boardId: board.id,
        gameSubmission: true,
        authorId: { in: board.participants },
      },
      select: { id: true, authorId: true },
    });
    if (submissions.length !== board.participants.length) {
      return res.status(409).json({ error: "SUBMISSIONS_INCOMPLETE" });
    }
    const drawing = submissions.find((submission) => submission.id === req.body.drawingId);
    if (!drawing) return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
    if (drawing.authorId === req.user.id) {
      return res.status(400).json({ error: "CANNOT_VOTE_FOR_SELF" });
    }
    try {
      await prisma.roundVote.create({
        data: { boardId: board.id, voterId: req.user.id, drawingId: drawing.id },
      });
    } catch (err) {
      // P2002: this participant already has a vote in this round
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return res.status(409).json({ error: "ALREADY_VOTED" });
      }
      throw err;
    }
    const voteCount = await prisma.roundVote.count({ where: { drawingId: drawing.id } });
    res.status(201).json({ voteCount });
  },
);

drawingsRouter.post("/rounds/:boardId/publish", async (req, res) => {
  const board = await prisma.board.findFirst({
    where: {
      id: req.params.boardId,
      members: { some: { userId: req.user.id } },
    },
    select: { id: true, startedAt: true, participants: true },
  });
  if (!board) return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  if (!board.startedAt) return res.status(409).json({ error: "GAME_NOT_STARTED" });
  if (!board.participants.includes(req.user.id)) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  const [submittedCount, unpublishedCount] = await Promise.all([
    prisma.drawing.count({
      where: { boardId: board.id, gameSubmission: true, authorId: { in: board.participants } },
    }),
    prisma.drawing.count({
      where: { boardId: board.id, gameSubmission: true },
    }),
  ]);
  if (submittedCount !== board.participants.length || unpublishedCount !== submittedCount) {
    return res.status(409).json({ error: "SUBMISSIONS_INCOMPLETE" });
  }
  const result = await prisma.drawing.updateMany({
    where: { boardId: board.id, gameSubmission: true, published: false, authorId: { in: board.participants } },
    data: { published: true },
  });
  // The drawings now count in the gallery: badges for every player, not
  // only the one who published. A failure takes nothing from the round.
  const awarded = await Promise.all(
    board.participants.map((userId) =>
      awardBadges(userId).catch((err) => {
        req.log.error({ err, userId }, "Giving badges failed");
        return [];
      }),
    ),
  );
  res.json({
    publishedCount: result.count,
    newBadges: awarded[board.participants.indexOf(req.user.id)],
  });
});

// The orders the gallery can be listed in. The id breaks ties (same
// millisecond, same title): the order never changes between two requests,
// so a cursor always finds its place again, whatever the sort.
const SORTS = {
  recent: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  title: [{ title: "asc" }, { id: "asc" }],
  title_desc: [{ title: "desc" }, { id: "desc" }],
};

const listQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    // The id of the last drawing of the previous page
    cursor: z.uuid().optional(),
    // Words in the title. Empty: no filter.
    q: z.string().trim().max(100).optional(),
    // A username: stored in lowercase, typed in any case. Empty: no filter.
    author: z.string().trim().toLowerCase().max(30).optional(),
    // Published between these two moments (ISO dates, both included)
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    sort: z.enum(Object.keys(SORTS)).default("recent"),
  })
  .refine(({ from, to }) => !from || !to || new Date(from) <= new Date(to), {
    message: "from must not be after to",
    path: ["to"],
  });

// The gallery, one page at a time, filtered and sorted. nextCursor goes in
// the next request with the same filters, and is null on the last page.
// total counts every drawing matching the filters.
drawingsRouter.get("/", async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { limit, cursor, q, author, from, to, sort } = parsed.data;
  const where = {
    // Drawings of a multiplayer round stay hidden until the round is published
    published: true,
    // ILIKE in Postgres: capital letters ignored. Prisma leaves % and _ as
    // they are, and they are wildcards there: "a_b" would also find "axb".
    // Escaped, they are plain characters again.
    ...(q && {
      title: { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" },
    }),
    ...(author && { author: { username: author } }),
    ...((from || to) && {
      createdAt: {
        ...(from && { gte: new Date(from) }),
        ...(to && { lte: new Date(to) }),
      },
    }),
  };
  const [drawings, total] = await Promise.all([
    // One more than asked: if it comes back, there is a next page
    prisma.drawing.findMany({
      where,
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      orderBy: SORTS[sort],
      include: {
        author: publicUser,
        _count: { select: { votes: true } },
        votes: { where: { userId: req.user.id }, select: { userId: true } },
      },
    }),
    prisma.drawing.count({ where }),
  ]);
  const page = drawings.slice(0, limit);
  res.json({
    drawings: page.map((drawing) => drawingJson(drawing, req.user.id)),
    nextCursor: drawings.length > limit ? page.at(-1).id : null,
    total,
  });
});

drawingsRouter.get("/:id", async (req, res) => {
  const drawing = await findDrawing(req.params.id, {
    include: {
      author: publicUser,
      _count: { select: { votes: true } },
      votes: { where: { userId: req.user.id }, select: { userId: true } },
    },
  });
  if (!drawing || !drawing.published) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  res.json({ drawing: drawingJson(drawing, req.user.id) });
});

drawingsRouter.post("/:id/vote", async (req, res) => {
  const drawing = await findDrawing(req.params.id, {
    where: { published: true },
    select: { id: true, authorId: true },
  });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  // Same rule as a game: no vote for your own drawing
  if (drawing.authorId === req.user.id) {
    return res.status(400).json({ error: "CANNOT_VOTE_FOR_SELF" });
  }
  try {
    await prisma.drawingVote.upsert({
      where: { drawingId_userId: { drawingId: drawing.id, userId: req.user.id } },
      create: { drawingId: drawing.id, userId: req.user.id },
      update: {},
    });
  } catch (err) {
    // Two clicks can race before either request sees the existing vote.
    // The unique key makes the second request a successful no-op.
    if (err?.code !== "P2002") {
      throw err;
    }
  }
  const voteCount = await prisma.drawingVote.count({ where: { drawingId: drawing.id } });
  res.json({ voteCount, hasVoted: true });
});

drawingsRouter.delete("/:id/vote", async (req, res) => {
  const drawing = await findDrawing(req.params.id, { where: { published: true }, select: { id: true } });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  await prisma.drawingVote.deleteMany({
    where: { drawingId: drawing.id, userId: req.user.id },
  });
  const voteCount = await prisma.drawingVote.count({ where: { drawingId: drawing.id } });
  res.json({ voteCount, hasVoted: false });
});

// The image itself, only for signed-in users: the API sends it, not Nginx
drawingsRouter.get("/:id/image", async (req, res, next) => {
  const drawing = await findDrawing(req.params.id, {
    select: { id: true, mimeType: true, published: true, boardId: true },
  });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  if (!drawing.published) {
    if (!drawing.boardId) return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
    const membership = await prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId: drawing.boardId, userId: req.user.id } },
      select: { boardId: true },
    });
    if (!membership) return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  const headers = {
    // The type found when it was published, not guessed again
    "Content-Type": drawing.mimeType,
    "X-Content-Type-Options": "nosniff",
    // Opened on its own in a tab, the file can run nothing
    "Content-Security-Policy": "default-src 'none'; sandbox",
    // An id always points to the same image: the browser keeps it a day,
    // for this user only
    "Cache-Control": "private, max-age=86400, immutable",
  };
  res.sendFile(filePath(drawing.id), { headers }, (err) => {
    if (!err) {
      return;
    }
    if (err.code === "ENOENT" && !res.headersSent) {
      req.log.error({ drawingId: drawing.id }, "Image file is missing");
      return res.status(404).json({ error: "IMAGE_NOT_FOUND" });
    }
    next(err);
  });
});

drawingsRouter.delete("/:id", async (req, res) => {
  const drawing = await findDrawing(req.params.id, {
    select: { id: true, authorId: true },
  });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  if (drawing.authorId !== req.user.id) {
    return res.status(403).json({ error: "NOT_AUTHOR" });
  }
  // deleteMany: a second delete at the same moment finds nothing, no error
  const { count } = await prisma.drawing.deleteMany({
    where: { id: drawing.id },
  });
  if (count === 0) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  // The row goes first: if the file stays, nobody can reach it anymore,
  // it only takes space
  await deleteFile(drawing.id).catch((err) => {
    req.log.error({ err, drawingId: drawing.id }, "Removing an image failed");
  });
  res.status(204).end();
});
