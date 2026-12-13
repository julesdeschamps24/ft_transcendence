import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "./db.js";
import { emitToUsers } from "./realtime.js";
import { findByUsername } from "./users.js";
import { validateBody } from "./validate.js";

// Private messages. Mounted behind requireAuth on /api/messages: req.user
// is always set. Sent with a route, received live with the socket event
// chat:message, in every open tab of both people.
export const messagesRouter = express.Router();

const PAGE_SIZE = 50;

const messageSelect = {
  id: true,
  senderId: true,
  recipientId: true,
  content: true,
  createdAt: true,
};

// Both directions of a conversation
function between(userId, otherId) {
  return {
    OR: [
      { senderId: userId, recipientId: otherId },
      { senderId: otherId, recipientId: userId },
    ],
  };
}

const historyQuery = z.object({
  // The oldest message the front already has: the page ends just before it
  before: z.uuid().optional(),
});

// The 50 latest messages with someone, the oldest first: the front shows
// them top to bottom. ?before=<id> gives the 50 before that one.
messagesRouter.get("/:username", async (req, res) => {
  const parsed = historyQuery.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "VALIDATION_ERROR",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const other = await findByUsername(req.params.username);
  if (!other) {
    return res.status(404).json({ error: "USER_NOT_FOUND" });
  }
  const where = between(req.user.id, other.id);
  if (parsed.data.before) {
    // Only a message of this conversation can mark the page
    const before = await prisma.message.findFirst({
      where: { id: parsed.data.before, ...where },
      select: { id: true, createdAt: true },
    });
    if (!before) {
      return res.status(400).json({ error: "VALIDATION_ERROR" });
    }
    // Same date: the id decides, as in orderBy below
    where.AND = {
      OR: [
        { createdAt: { lt: before.createdAt } },
        { createdAt: before.createdAt, id: { lt: before.id } },
      ],
    };
  }
  const messages = await prisma.message.findMany({
    where,
    select: messageSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE,
  });
  res.json({ messages: messages.reverse() });
});

// Enough to chat, not to flood: 20 messages in 10 seconds per user
const sendLimiter = rateLimit({
  windowMs: 10 * 1000,
  limit: 20,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_MESSAGES" },
});

const sendBody = z.object({
  content: z.string().trim().min(1).max(1000),
});

messagesRouter.post(
  "/:username",
  sendLimiter,
  validateBody(sendBody),
  async (req, res) => {
    const other = await findByUsername(req.params.username);
    if (!other) {
      return res.status(404).json({ error: "USER_NOT_FOUND" });
    }
    if (other.id === req.user.id) {
      return res.status(400).json({ error: "CANNOT_MESSAGE_SELF" });
    }
    // Stored and sent as plain text: the front shows it as text, never as HTML
    const message = await prisma.message.create({
      data: {
        senderId: req.user.id,
        recipientId: other.id,
        content: req.body.content,
      },
      select: messageSelect,
    });
    emitToUsers([other.id, req.user.id], "chat:message", { message });
    res.status(201).json({ message });
  },
);
