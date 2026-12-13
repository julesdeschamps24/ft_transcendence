import { randomUUID } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { publicUser } from "./boards.js";
import { prisma } from "./db.js";
import {
  deleteFile,
  detectFileType,
  filePath,
  MAX_FILE_BYTES,
  saveFile,
} from "./storage.js";
import { readUpload } from "./upload.js";

// Files attached to a board: reference images and PDFs. Mounted behind
// requireAuth on /api/boards/:id/files. Only the board's members get in.
export const boardFilesRouter = express.Router({ mergeParams: true });

// What the front gets: who uploaded it (no email), and where to open it
function fileJson(file) {
  return {
    ...file,
    contentUrl: `/api/boards/${file.boardId}/files/${file.id}/content`,
  };
}

// The name shown and used on download: what the uploader's computer called
// it, without folders or invisible control characters, 200 characters at most
function cleanName(original) {
  const base = (original ?? "").split(/[\\/]/).pop();
  const visible = [...base]
    .filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)
    .join("")
    .trim();
  return visible.slice(0, 200) || "fichier";
}

// For Content-Disposition: the name as UTF-8 (filename*), and a plain ASCII
// copy for old clients (filename)
function dispositionName(name) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return `filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

// Every route here: the board must exist and the user be a member.
// Otherwise the same 404 as the board routes, for a board that exists or not.
boardFilesRouter.use(async (req, res, next) => {
  const boardId = req.params.id;
  const membership =
    z.uuid().safeParse(boardId).success &&
    (await prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: req.user.id } },
      select: { board: { select: { id: true, ownerId: true } } },
    }));
  if (!membership) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  req.board = membership.board;
  next();
});

// The file with this id, if it belongs to this board
function findFile(req, query = {}) {
  const { fileId } = req.params;
  if (!z.uuid().safeParse(fileId).success) {
    return null;
  }
  return prisma.boardFile.findFirst({
    where: { id: fileId, boardId: req.board.id },
    ...query,
  });
}

// Keeps the disk from filling up: 30 files per user per hour.
// Refused uploads do not count.
const attachLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  skipFailedRequests: true,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_UPLOADS" },
});

// One file (10 MB at most), nothing else
const readFile = readUpload({
  field: "file",
  maxBytes: MAX_FILE_BYTES,
  fields: 0,
});

// Attaches a file. multipart/form-data with a single field: file.
boardFilesRouter.post("/", attachLimiter, readFile, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: { file: ["File is required"] },
    });
  }
  const mimeType = detectFileType(req.file.buffer);
  if (!mimeType) {
    return res.status(415).json({ error: "UNSUPPORTED_FILE_TYPE" });
  }
  const id = randomUUID();
  await saveFile(id, req.file.buffer);
  let file;
  try {
    file = await prisma.boardFile.create({
      data: {
        id,
        boardId: req.board.id,
        uploaderId: req.user.id,
        name: cleanName(req.file.originalname),
        mimeType,
        size: req.file.size,
      },
      include: { uploader: publicUser },
    });
  } catch (err) {
    // Without its row, the file would stay on disk forever
    await deleteFile(id).catch((cleanupErr) => {
      req.log.error(
        { err: cleanupErr, fileId: id },
        "Removing an orphan file failed",
      );
    });
    throw err;
  }
  res.status(201).json({ file: fileJson(file) });
});

// The board's files, the newest first
boardFilesRouter.get("/", async (req, res) => {
  const files = await prisma.boardFile.findMany({
    where: { boardId: req.board.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { uploader: publicUser },
  });
  res.json({ files: files.map(fileJson) });
});

// The file itself, shown in the browser (images, PDF) under its own name
boardFilesRouter.get("/:fileId/content", async (req, res, next) => {
  const file = await findFile(req, {
    select: { id: true, name: true, mimeType: true },
  });
  if (!file) {
    return res.status(404).json({ error: "FILE_NOT_FOUND" });
  }
  const headers = {
    // The type found when it was uploaded, not guessed again
    "Content-Type": file.mimeType,
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; ${dispositionName(file.name)}`,
    // An image opened on its own can run nothing (sandbox). A PDF opens
    // in the browser's own viewer: it is left free to load there, and its
    // type with nosniff already keeps it from being read as a web page.
    "Content-Security-Policy":
      file.mimeType === "application/pdf"
        ? "default-src 'none'; object-src 'self'"
        : "default-src 'none'; sandbox",
    // An id always points to the same file: the browser keeps it a day,
    // for this user only
    "Cache-Control": "private, max-age=86400, immutable",
  };
  res.sendFile(filePath(file.id), { headers }, (err) => {
    if (!err) {
      return;
    }
    if (err.code === "ENOENT" && !res.headersSent) {
      req.log.error({ fileId: file.id }, "Board file is missing on disk");
      return res.status(404).json({ error: "FILE_NOT_FOUND" });
    }
    next(err);
  });
});

// Whoever uploaded it, or the board's creator, may remove it
boardFilesRouter.delete("/:fileId", async (req, res) => {
  const file = await findFile(req, {
    select: { id: true, uploaderId: true },
  });
  if (!file) {
    return res.status(404).json({ error: "FILE_NOT_FOUND" });
  }
  if (file.uploaderId !== req.user.id && req.board.ownerId !== req.user.id) {
    return res.status(403).json({ error: "NOT_ALLOWED" });
  }
  // deleteMany: a second delete at the same moment finds nothing, no error
  const { count } = await prisma.boardFile.deleteMany({
    where: { id: file.id },
  });
  if (count === 0) {
    return res.status(404).json({ error: "FILE_NOT_FOUND" });
  }
  // The row goes first: if the file stays, nobody can reach it anymore
  await deleteFile(file.id).catch((err) => {
    req.log.error({ err, fileId: file.id }, "Removing a board file failed");
  });
  res.status(204).end();
});
