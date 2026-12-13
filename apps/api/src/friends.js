import express from "express";
import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "./db.js";
import { isOnline } from "./presence.js";
import { findByUsername, publicUserSelect } from "./users.js";

// Friends. Mounted behind requireAuth on /api/friends: req.user is always
// set. Adding someone is immediate and both ways (see schema.prisma).
export const friendsRouter = express.Router();

function friendJson(user) {
  return { ...user, isOnline: isOnline(user.id) };
}

// My friends, by username
friendsRouter.get("/", async (req, res) => {
  const rows = await prisma.friendship.findMany({
    where: { userId: req.user.id },
    select: { friend: { select: publicUserSelect } },
    orderBy: { friend: { username: "asc" } },
  });
  res.json({ friends: rows.map((row) => friendJson(row.friend)) });
});

friendsRouter.post("/:username", async (req, res) => {
  const friend = await findByUsername(req.params.username);
  if (!friend) {
    return res.status(404).json({ error: "USER_NOT_FOUND" });
  }
  if (friend.id === req.user.id) {
    return res.status(400).json({ error: "CANNOT_ADD_SELF" });
  }
  try {
    // Both directions or neither
    await prisma.friendship.createMany({
      data: [
        { userId: req.user.id, friendId: friend.id },
        { userId: friend.id, friendId: req.user.id },
      ],
    });
  } catch (err) {
    // P2002: a row is already there, the primary key refuses it
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return res.status(409).json({ error: "ALREADY_FRIENDS" });
    }
    throw err;
  }
  res.status(201).json({ friend: friendJson(friend) });
});

friendsRouter.delete("/:username", async (req, res) => {
  const friend = await findByUsername(req.params.username);
  if (!friend) {
    return res.status(404).json({ error: "USER_NOT_FOUND" });
  }
  const { count } = await prisma.friendship.deleteMany({
    where: {
      OR: [
        { userId: req.user.id, friendId: friend.id },
        { userId: friend.id, friendId: req.user.id },
      ],
    },
  });
  if (count === 0) {
    return res.status(404).json({ error: "NOT_FRIENDS" });
  }
  res.status(204).end();
});
