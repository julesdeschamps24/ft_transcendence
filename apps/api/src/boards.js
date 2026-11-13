import { randomInt } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "./db.js";
import { closeBoard, removeFromBoard } from "./realtime.js";
import { deleteFile } from "./storage.js";
import { validateBody } from "./validate.js";

// Drawing boards. Mounted behind requireAuth: req.user is always set.
export const boardsRouter = express.Router();

// No 0, O, 1, I or L: a code is easy to read out loud
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const CODE_PATTERN = /^[A-HJKMNP-Z2-9]{8}$/;

function generateCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

// Runs write() with a new code. Two boards drawing the same code is very
// unlikely (31^8 codes, about 850 billion), but the database refuses it
// (P2002, unique constraint): draw another one.
async function withNewCode(write) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write(generateCode());
    } catch (err) {
      if (err.code !== "P2002" || attempt === 3) {
        throw err;
      }
    }
  }
}

// What other users may see of someone: never the email
export const publicUser = {
  select: { id: true, username: true, displayUsername: true, image: true },
};

// Only the owner gets the code
function boardJson(board, userId) {
  if (board.ownerId === userId) {
    return board;
  }
  const withoutCode = { ...board };
  delete withoutCode.code;
  return withoutCode;
}

// The board, if the user is one of its members. Otherwise null: someone
// outside gets the same 404 as for a board that does not exist.
function findMemberBoard(boardId, userId, include) {
  return prisma.board.findFirst({
    where: { id: boardId, members: { some: { userId } } },
    include,
  });
}

// My boards, the last joined first
boardsRouter.get("/", async (req, res) => {
  const memberships = await prisma.boardMember.findMany({
    where: { userId: req.user.id },
    orderBy: { joinedAt: "desc" },
    include: { board: { include: { owner: publicUser } } },
  });
  res.json({
    boards: memberships.map((m) => boardJson(m.board, req.user.id)),
  });
});

const createBody = z.object({
  title: z.string().trim().min(1).max(100),
});

// The owner is a member too: "my boards" and access checks only look there
boardsRouter.post("/", validateBody(createBody), async (req, res) => {
  const board = await withNewCode((code) =>
    prisma.board.create({
      data: {
        title: req.body.title,
        code,
        ownerId: req.user.id,
        members: { create: { userId: req.user.id } },
      },
      include: { owner: publicUser },
    }),
  );
  res.status(201).json({ board });
});

// Against guessing codes: 10 failed attempts per user every 15 minutes.
// Counted per user, not per IP address: behind Nginx they all share one.
// A successful join does not count.
const joinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_ATTEMPTS" },
});

const joinBody = z.object({
  // Typed by a person: lower case, spaces and dashes are fine
  code: z
    .string()
    .transform((code) => code.toUpperCase().replace(/[\s-]/g, ""))
    .pipe(z.string().regex(CODE_PATTERN)),
});

boardsRouter.post(
  "/join",
  joinLimiter,
  validateBody(joinBody),
  async (req, res) => {
    const board = await prisma.board.findUnique({
      where: { code: req.body.code },
    });
    if (!board) {
      return res.status(404).json({ error: "BOARD_NOT_FOUND" });
    }
    // Already a member: nothing changes, same answer
    await prisma.boardMember.upsert({
      where: { boardId_userId: { boardId: board.id, userId: req.user.id } },
      create: { boardId: board.id, userId: req.user.id },
      update: {},
    });
    res.json({ board: { id: board.id, title: board.title } });
  },
);

// A board and its members, the first joined first
boardsRouter.get("/:id", async (req, res) => {
  const board = await findMemberBoard(req.params.id, req.user.id, {
    owner: publicUser,
    members: {
      orderBy: { joinedAt: "asc" },
      select: { joinedAt: true, user: publicUser },
    },
  });
  if (!board) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  res.json({ board: boardJson(board, req.user.id) });
});

// The owner changes the code: the old one stops working, members stay
boardsRouter.post("/:id/code", async (req, res) => {
  const board = await findMemberBoard(req.params.id, req.user.id);
  if (!board) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  if (board.ownerId !== req.user.id) {
    return res.status(403).json({ error: "NOT_OWNER" });
  }
  const updated = await withNewCode((code) =>
    prisma.board.update({
      where: { id: board.id },
      data: { code },
      select: { code: true },
    }),
  );
  res.json({ code: updated.code });
});

// The owner removes a member, or a member leaves. The owner cannot leave:
// they delete the board instead.
boardsRouter.delete("/:id/members/:userId", async (req, res) => {
  const board = await findMemberBoard(req.params.id, req.user.id);
  if (!board) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  const { userId } = req.params;
  if (userId !== req.user.id && board.ownerId !== req.user.id) {
    return res.status(403).json({ error: "NOT_OWNER" });
  }
  if (userId === board.ownerId) {
    return res.status(400).json({ error: "OWNER_CANNOT_LEAVE" });
  }
  const { count } = await prisma.boardMember.deleteMany({
    where: { boardId: board.id, userId },
  });
  if (count === 0) {
    return res.status(404).json({ error: "MEMBER_NOT_FOUND" });
  }
  // Their tabs open on the board leave it now, not at the next reload
  await removeFromBoard(board.id, userId);
  res.status(204).end();
});

// Only the owner deletes a board. Its members and files go with it.
boardsRouter.delete("/:id", async (req, res) => {
  const board = await findMemberBoard(req.params.id, req.user.id);
  if (!board) {
    return res.status(404).json({ error: "BOARD_NOT_FOUND" });
  }
  if (board.ownerId !== req.user.id) {
    return res.status(403).json({ error: "NOT_OWNER" });
  }
  // The database removes the file rows with the board (onDelete:
  // Cascade), the files on disk are removed here
  const files = await prisma.boardFile.findMany({
    where: { boardId: board.id },
    select: { id: true },
  });
  await prisma.board.delete({ where: { id: board.id } });
  await closeBoard(board.id);
  for (const { id } of files) {
    await deleteFile(id).catch((err) => {
      req.log.error({ err, fileId: id }, "Removing a board file failed");
    });
  }
  res.status(204).end();
});
