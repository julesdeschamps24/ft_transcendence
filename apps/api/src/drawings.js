import { randomUUID } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { publicUser } from "./boards.js";
import { prisma } from "./db.js";
import {
  deleteImage,
  detectImageType,
  imagePath,
  MAX_IMAGE_BYTES,
  saveImage,
} from "./storage.js";
import { validateBody } from "./validate.js";

// The gallery. Mounted behind requireAuth: req.user is always set.
// Every signed-in user sees every drawing; only its author deletes it.
export const drawingsRouter = express.Router();

// What the front gets: the author without email, and where to load the image
function drawingJson(drawing, userId) {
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
  return prisma.drawing.findUnique({ where: { id }, ...query });
}

// Keeps the disk from filling up: 20 published drawings per user per hour.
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

// The image stays in memory (5 MB at most) until its first bytes are
// checked: nothing reaches the disk before that. One file, two text fields.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 2, parts: 3 },
}).single("image");

// Turns multer's errors into answers. They all come from what was sent:
// one of the limits above (MulterError), or a broken form found by busboy
// ("Unexpected end of form"). With the file in memory, nothing on the
// server's side can fail here.
function readUpload(req, res, next) {
  upload(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "FILE_TOO_LARGE" });
    }
    req.log.warn({ err }, "Upload refused");
    res.status(400).json({ error: "VALIDATION_ERROR" });
  });
}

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
  readUpload,
  validateBody(publishBody),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        fields: { image: ["Image is required"] },
      });
    }
    const mimeType = detectImageType(req.file.buffer);
    if (!mimeType) {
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
    await saveImage(id, req.file.buffer);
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
      await deleteImage(id).catch((cleanupErr) => {
        req.log.error(
          { err: cleanupErr, drawingId: id },
          "Removing an orphan image failed",
        );
      });
      throw err;
    }
    res.status(201).json({ drawing: drawingJson(drawing, req.user.id) });
  },
);

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  // The id of the last drawing of the previous page
  cursor: z.uuid().optional(),
});

// The gallery, newest first, one page at a time. nextCursor goes in the
// next request, and is null on the last page.
drawingsRouter.get("/", async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { limit, cursor } = parsed.data;
  // One more than asked: if it comes back, there is a next page
  const drawings = await prisma.drawing.findMany({
    take: limit + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    // The id breaks ties between drawings published the same millisecond
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: {
      author: publicUser,
      _count: { select: { votes: true } },
      votes: { where: { userId: req.user.id }, select: { userId: true } },
    },
  });
  const page = drawings.slice(0, limit);
  res.json({
    drawings: page.map((drawing) => drawingJson(drawing, req.user.id)),
    nextCursor: drawings.length > limit ? page.at(-1).id : null,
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
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
  }
  res.json({ drawing: drawingJson(drawing, req.user.id) });
});

drawingsRouter.post("/:id/vote", async (req, res) => {
  const drawing = await findDrawing(req.params.id, { select: { id: true } });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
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
  const drawing = await findDrawing(req.params.id, { select: { id: true } });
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
    select: { id: true, mimeType: true },
  });
  if (!drawing) {
    return res.status(404).json({ error: "DRAWING_NOT_FOUND" });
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
  res.sendFile(imagePath(drawing.id), { headers }, (err) => {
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
  await deleteImage(drawing.id).catch((err) => {
    req.log.error({ err, drawingId: drawing.id }, "Removing an image failed");
  });
  res.status(204).end();
});
