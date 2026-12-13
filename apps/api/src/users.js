import { randomUUID } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { userStats } from "./badges.js";
import { prisma } from "./db.js";
import { isOnline } from "./presence.js";
import {
  deleteFile,
  detectFileType,
  filePath,
  IMAGE_TYPES,
  saveFile,
} from "./storage.js";
import { readUpload } from "./upload.js";

// Profiles and avatars. Both routers are mounted behind requireAuth:
// req.user is always set.
export const usersRouter = express.Router();
export const avatarRouter = express.Router();

// What anyone sees of a user: never the email
export const publicUserSelect = {
  id: true,
  username: true,
  displayUsername: true,
  image: true,
};

// Same rule as the username plugin: 3 to 30 letters, digits, _ or .
// Anything else cannot exist, no need to ask the database.
const usernameParam = z.string().regex(/^[a-zA-Z0-9_.]{3,30}$/);

// The user with this username, or null. The plugin stores it in lowercase.
export function findByUsername(username, select = publicUserSelect) {
  if (!usernameParam.safeParse(username).success) {
    return null;
  }
  return prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select,
  });
}

// A profile: who they are, their numbers, and where I stand with them
usersRouter.get("/:username", async (req, res) => {
  const user = await findByUsername(req.params.username, {
    ...publicUserSelect,
    bio: true,
    createdAt: true,
  });
  if (!user) {
    return res.status(404).json({ error: "USER_NOT_FOUND" });
  }
  const [stats, badges, friendship] = await Promise.all([
    userStats(user.id),
    prisma.userBadge.findMany({
      where: { userId: user.id },
      select: { badge: true },
      orderBy: { unlockedAt: "asc" },
    }),
    prisma.friendship.findUnique({
      where: { userId_friendId: { userId: req.user.id, friendId: user.id } },
      select: { userId: true },
    }),
  ]);
  res.json({
    user,
    stats: {
      drawings: stats.drawings,
      points: stats.points,
      badges: badges.map((b) => b.badge),
    },
    isOnline: isOnline(user.id),
    isFriend: Boolean(friendship),
    isMe: user.id === req.user.id,
  });
});

// The avatar file. The URL carries the file's id (?v=): a new avatar gets a
// new URL, so the browser can keep each one for a day.
usersRouter.get("/:id/avatar", async (req, res, next) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: { avatarId: true, avatarType: true },
  });
  if (!user?.avatarId) {
    return res.status(404).json({ error: "AVATAR_NOT_FOUND" });
  }
  const headers = {
    "Content-Type": user.avatarType,
    "X-Content-Type-Options": "nosniff",
    // Opened on its own in a tab, the file can run nothing
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "private, max-age=86400",
  };
  res.sendFile(filePath(user.avatarId), { headers }, (err) => {
    if (!err) {
      return;
    }
    if (err.code === "ENOENT" && !res.headersSent) {
      req.log.error({ userId: req.params.id }, "Avatar file is missing");
      return res.status(404).json({ error: "AVATAR_NOT_FOUND" });
    }
    next(err);
  });
});

// An avatar is small: it is shown at 128 px at most
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const readAvatar = readUpload({
  field: "avatar",
  maxBytes: MAX_AVATAR_BYTES,
  fields: 0,
});

// 20 changes an hour per user is plenty; failed uploads do not count
const avatarLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  skipFailedRequests: true,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_UPLOADS" },
});

// Replaces my avatar. multipart/form-data with one file: avatar.
avatarRouter.post("/", avatarLimiter, readAvatar, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: { avatar: ["Avatar is required"] },
    });
  }
  // Only the content counts, not the name or the type the browser announces
  const avatarType = detectFileType(req.file.buffer);
  if (!IMAGE_TYPES.includes(avatarType)) {
    return res.status(415).json({ error: "UNSUPPORTED_FILE_TYPE" });
  }
  const avatarId = randomUUID();
  const image = `/api/users/${req.user.id}/avatar?v=${avatarId}`;
  const before = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { avatarId: true },
  });
  await saveFile(avatarId, req.file.buffer);
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarId, avatarType, image },
    });
  } catch (err) {
    // No row points to the new file: remove it, then let app.js answer 500
    await deleteFile(avatarId);
    throw err;
  }
  if (before?.avatarId) {
    await deleteFile(before.avatarId);
  }
  res.json({ image });
});

// Back to the default avatar
avatarRouter.delete("/", async (req, res) => {
  const before = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { avatarId: true },
  });
  await prisma.user.update({
    where: { id: req.user.id },
    data: { avatarId: null, avatarType: null, image: null },
  });
  if (before?.avatarId) {
    await deleteFile(before.avatarId);
  }
  res.status(204).end();
});
