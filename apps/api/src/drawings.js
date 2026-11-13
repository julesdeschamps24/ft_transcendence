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
  MAX_IMAGE_BYTES,
  saveImage,
} from "./storage.js";
import { validateBody } from "./validate.js";

// The gallery. Mounted behind requireAuth: req.user is always set.
export const drawingsRouter = express.Router();

// What the front gets: the author without email, and where to load the image
function drawingJson(drawing) {
  return { ...drawing, imageUrl: `/api/drawings/${drawing.id}/image` };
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
    res.status(201).json({ drawing: drawingJson(drawing) });
  },
);
