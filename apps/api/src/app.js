import { randomUUID } from "node:crypto";
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { pinoHttp } from "pino-http";
import { auth } from "./auth.js";
import { boardFilesRouter } from "./boardFiles.js";
import { boardsRouter } from "./boards.js";
import { challengesRouter } from "./challenges.js";
import { prisma } from "./db.js";
import { drawingsRouter } from "./drawings.js";
import { friendsRouter } from "./friends.js";
import { leaderboardRouter } from "./leaderboard.js";
import { logger } from "./logger.js";
import { messagesRouter } from "./messages.js";
import { progressRouter } from "./progress.js";
import { requireAuth } from "./requireAuth.js";
import { avatarRouter, usersRouter } from "./users.js";

const app = express();

app.disable("x-powered-by");
app.use(
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) {
        return "error";
      }
      if (res.statusCode >= 400) {
        return "warn";
      }
      return "info";
    },
  }),
);
// Sign up, sign in, sign out... Better Auth reads the request body itself,
// so this must come before express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());

// Liveness: the process answers. Cheap, Docker calls it every 10 s.
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Readiness: the API can also reach the database
app.get("/api/ready", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    // pino-http logs res.err with the request
    res.err = err;
    return res.status(503).json({ error: "DB_UNAVAILABLE" });
  }
  res.json({ status: "ok" });
});

// The signed-in user. Also an example of a protected route.
app.get("/api/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Drawing boards and their files, for signed-in users only
app.use("/api/boards/:id/files", requireAuth, boardFilesRouter);
app.use("/api/boards", requireAuth, boardsRouter);

// The gallery, for signed-in users only
app.use("/api/drawings", requireAuth, drawingsRouter);

// The daily challenge, for signed-in users only
app.use("/api/challenges", requireAuth, challengesRouter);

// My points, streaks and badges, and everyone's ranks
app.use("/api/me/progress", requireAuth, progressRouter);
app.use("/api/leaderboard", requireAuth, leaderboardRouter);

// Profiles, my avatar, and my friends
app.use("/api/users", requireAuth, usersRouter);
app.use("/api/me/avatar", requireAuth, avatarRouter);
app.use("/api/friends", requireAuth, friendsRouter);

// Private messages, received live through the socket
app.use("/api/messages", requireAuth, messagesRouter);

app.use((req, res) => {
  res.status(404).json({ error: "NOT_FOUND" });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "INVALID_JSON" });
  }
  // express.json() refuses a body over 100 kB
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "PAYLOAD_TOO_LARGE" });
  }
  // pino-http logs res.err with the request, stack included
  res.err = err;
  res.status(500).json({ error: "INTERNAL_ERROR" });
});

export default app;
