import { fromNodeHeaders } from "better-auth/node";
import { Server } from "socket.io";
import { z } from "zod";
import { auth } from "./auth.js";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { socketClosed, socketOpened } from "./presence.js";
import { randomTheme } from "./themes.js";
import {
  addStroke,
  cancelInput,
  clearStrokes,
  forgetStrokes,
  openStrokes,
  previewInput,
  releaseStrokes,
  strokeInput,
  undoStroke,
} from "./strokes.js";

// The site as the browser sees it: a socket opened from another site is refused
const siteOrigin = new URL(env.BETTER_AUTH_URL).origin;

// Players a game needs to start (see game:start)
export const MIN_PLAYERS = 3;

// Set by createRealtime. Kept here for the routes that change a board's
// members (see removeFromBoard and closeBoard).
let io;

const joinPayload = z.object({ boardId: z.uuid() });

// At most max calls per second, for one socket and one kind of message.
// Someone drawing normally stays far below.
function perSecond(max) {
  let windowStart = 0;
  let count = 0;
  return () => {
    const now = Date.now();
    if (now - windowStart >= 1000) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= max;
  };
}

// The answer callback of a message sent without data, like
// emitWithAck("stroke:undo"), comes first: take the last argument.
function lastArgument(args) {
  return args[args.length - 1];
}

// Socket.IO on the API's HTTP server, under /socket.io/.
// Express keeps answering every other path.
export function createRealtime(server) {
  io = new Server(server, {
    // The front gets the client from npm (socket.io-client)
    serveClient: false,
    // Checked once, when a connection opens. The browser sends no Origin on
    // a same-site GET, which is how long polling starts, so only another
    // origin is refused: a page on another site always sends its own.
    allowRequest: (req, callback) => {
      const { origin } = req.headers;
      callback(null, origin === undefined || origin === siteOrigin);
    },
  });

  // Lets a socket connect only with a valid session cookie, like requireAuth.
  // Otherwise the client gets a connect_error with the message UNAUTHENTICATED.
  // Socket.IO does not wait for an async middleware's errors: catch them here.
  io.use(async (socket, next) => {
    try {
      const result = await auth.api.getSession({
        headers: fromNodeHeaders(socket.request.headers),
        // Only reads the session, see requireAuth.js
        query: { disableRefresh: true },
      });
      if (!result) {
        return next(new Error("UNAUTHENTICATED"));
      }
      socket.data.user = result.user;
      socket.data.session = result.session;
      next();
    } catch (err) {
      logger.error({ err }, "Socket authentication failed");
      next(new Error("INTERNAL_ERROR"));
    }
  });

  io.on("connection", (socket) => {
    const log = logger.child({
      socketId: socket.id,
      userId: socket.data.user.id,
    });
    log.info("Socket connected");

    // Every socket of a user is in their own room: chat messages and
    // presence reach all their tabs
    const userId = socket.data.user.id;
    socket.join(userRoom(userId));
    if (socketOpened(userId)) {
      sendFriendsPresence(userId, true).catch((err) => {
        log.error({ err }, "Sending online status failed");
      });
    }

    // Previews come often and cost nothing to drop; everything that
    // changes the drawing shares the other budget
    const allowPreview = perSecond(30);
    const allowWrite = perSecond(10);

    // Socket.IO does not catch the errors of an async handler either:
    // each handler below catches its own.
    socket.on("board:join", async (payload, ack) => {
      // The front sends it with emitWithAck: no callback, no answer possible
      if (typeof ack !== "function") {
        return;
      }
      try {
        const parsed = joinPayload.safeParse(payload);
        if (!parsed.success) {
          return ack({ error: "VALIDATION_ERROR" });
        }
        const { boardId } = parsed.data;
        // Same rule as the routes: only a member gets in, anyone else gets
        // the answer of a board that does not exist
        const membership = await prisma.boardMember.findUnique({
          where: { boardId_userId: { boardId, userId: socket.data.user.id } },
          select: {
            board: {
              select: { id: true, title: true, startedAt: true, participants: true },
            },
          },
        });
        if (!membership) {
          return ack({ error: "BOARD_NOT_FOUND" });
        }
        if (
          membership.board.startedAt
          && !membership.board.participants.includes(socket.data.user.id)
        ) {
          return ack({ error: "BOARD_NOT_FOUND" });
        }
        if (socket.data.boardId !== boardId) {
          await leaveBoard(socket);
        }
        // The strokes already there, in drawing order. The socket enters the
        // room in the same go: it gets every later stroke as an event.
        const strokes = await openStrokes(boardId, () => {
          socket.data.boardId = boardId;
          socket.join(boardRoom(boardId));
        });
        ack({ board: membership.board, strokes });
        await sendPresence(boardId);
      } catch (err) {
        log.error({ err }, "Joining a board failed");
        ack({ error: "INTERNAL_ERROR" });
      }
    });

    socket.on("game:start", async (ack) => {
      if (typeof ack !== "function") return;
      try {
        const { boardId } = socket.data;
        if (!boardId) return ack({ error: "NOT_IN_BOARD" });
        const board = await prisma.board.findUnique({
          where: { id: boardId },
          select: { ownerId: true, startedAt: true },
        });
        if (!board) return ack({ error: "BOARD_NOT_FOUND" });
        if (board.ownerId !== socket.data.user.id) {
          return ack({ error: "NOT_OWNER" });
        }
        if (board.startedAt) return ack({ error: "GAME_ALREADY_STARTED" });
        const sockets = await io.in(boardRoom(boardId)).fetchSockets();
        const participants = [...new Set(sockets.map((s) => s.data.user.id))];
        // Three at least: no one votes for their own drawing, so with two
        // players each one votes for the other and it is always a tie
        if (participants.length < MIN_PLAYERS) {
          return ack({ error: "NOT_ENOUGH_PLAYERS" });
        }
        const startedAt = new Date();
        const theme = randomTheme();
        const result = await prisma.board.updateMany({
          where: { id: boardId, startedAt: null },
          data: { startedAt, participants, theme },
        });
        if (result.count !== 1) return ack({ error: "GAME_ALREADY_STARTED" });
        io.to(boardRoom(boardId)).emit("game:started", {
          boardId,
          participants,
          theme,
        });
        ack({ participants, theme });
      } catch (err) {
        log.error({ err }, "Starting a multiplayer game failed");
        ack({ error: "INTERNAL_ERROR" });
      }
    });

    // The next points of a stroke being drawn, passed on to the others as
    // they come. Never stored, never answered: sent volatile, a lost packet
    // only makes the preview rougher until the finished stroke arrives.
    socket.on("stroke:preview", (payload) => {
      try {
        const { boardId } = socket.data;
        if (!boardId || !allowPreview()) {
          return;
        }
        const parsed = previewInput.safeParse(payload);
        if (!parsed.success) {
          return;
        }
        socket.to(boardRoom(boardId)).volatile.emit("stroke:preview", {
          boardId,
          authorId: socket.data.user.id,
          ...parsed.data,
        });
      } catch (err) {
        log.error({ err }, "Passing on a preview failed");
      }
    });

    // The stroke being drawn was dropped (or refused by stroke:add)
    socket.on("stroke:cancel", (payload) => {
      try {
        const { boardId } = socket.data;
        if (!boardId || !allowPreview()) {
          return;
        }
        const parsed = cancelInput.safeParse(payload);
        if (!parsed.success) {
          return;
        }
        socket.to(boardRoom(boardId)).emit("stroke:cancel", {
          boardId,
          authorId: socket.data.user.id,
          previewId: parsed.data.previewId,
        });
      } catch (err) {
        log.error({ err }, "Passing on a cancel failed");
      }
    });

    // A finished stroke: saved, then sent to everyone. Everyone applies
    // strokes in the order they arrive, which is the order saved.
    socket.on("stroke:add", async (payload, ack) => {
      if (typeof ack !== "function") {
        return;
      }
      try {
        const { boardId } = socket.data;
        if (!boardId) {
          return ack({ error: "NOT_IN_BOARD" });
        }
        if (!allowWrite()) {
          return ack({ error: "RATE_LIMITED" });
        }
        const parsed = strokeInput.safeParse(payload);
        if (!parsed.success) {
          return ack({ error: "VALIDATION_ERROR" });
        }
        const { previewId, ...fields } = parsed.data;
        const stroke = await addStroke(boardId, {
          authorId: socket.data.user.id,
          ...fields,
        });
        if (!stroke) {
          return ack({ error: "BOARD_FULL" });
        }
        // The others, the author's other tabs included, get it as an event.
        // The author gets it in the answer, with the id it now has.
        socket
          .to(boardRoom(boardId))
          .emit("stroke:added", { boardId, stroke, previewId });
        ack({ stroke });
      } catch (err) {
        log.error({ err }, "Adding a stroke failed");
        ack({ error: "INTERNAL_ERROR" });
      }
    });

    // Removes the sender's last stroke on the board, never someone else's
    socket.on("stroke:undo", async (...args) => {
      const ack = lastArgument(args);
      if (typeof ack !== "function") {
        return;
      }
      try {
        const { boardId } = socket.data;
        if (!boardId) {
          return ack({ error: "NOT_IN_BOARD" });
        }
        if (!allowWrite()) {
          return ack({ error: "RATE_LIMITED" });
        }
        const strokeId = await undoStroke(boardId, socket.data.user.id);
        if (!strokeId) {
          return ack({ error: "NOTHING_TO_UNDO" });
        }
        socket
          .to(boardRoom(boardId))
          .emit("stroke:removed", { boardId, strokeId });
        ack({ strokeId });
      } catch (err) {
        log.error({ err }, "Undoing a stroke failed");
        ack({ error: "INTERNAL_ERROR" });
      }
    });

    // Erases the whole board. Only its creator may, checked in the database
    // like in the routes.
    socket.on("board:clear", async (...args) => {
      const ack = lastArgument(args);
      if (typeof ack !== "function") {
        return;
      }
      try {
        const { boardId } = socket.data;
        if (!boardId) {
          return ack({ error: "NOT_IN_BOARD" });
        }
        if (!allowWrite()) {
          return ack({ error: "RATE_LIMITED" });
        }
        const board = await prisma.board.findUnique({
          where: { id: boardId },
          select: { ownerId: true },
        });
        // Same answer as the routes for someone who is not the creator
        if (board?.ownerId !== socket.data.user.id) {
          return ack({ error: "NOT_OWNER" });
        }
        await clearStrokes(boardId);
        socket.to(boardRoom(boardId)).emit("board:cleared", { boardId });
        ack({ ok: true });
      } catch (err) {
        log.error({ err }, "Clearing a board failed");
        ack({ error: "INTERNAL_ERROR" });
      }
    });

    socket.on("board:leave", () => {
      leaveBoard(socket).catch((err) => {
        log.error({ err }, "Leaving a board failed");
      });
    });

    socket.on("disconnect", (reason) => {
      log.info({ reason }, "Socket disconnected");
      if (socketClosed(userId)) {
        sendFriendsPresence(userId, false).catch((err) => {
          log.error({ err }, "Sending offline status failed");
        });
      }
      // Socket.IO has already taken the socket out of its rooms
      const { boardId } = socket.data;
      if (boardId) {
        sendPresence(boardId).catch((err) => {
          log.error({ err }, "Sending presence failed");
        });
      }
    });
  });

  return io;
}

function userRoom(userId) {
  return `user:${userId}`;
}

// Sends an event to every open tab of these users. Called by the routes
// (chat messages): a failure is logged, the route still succeeds.
export function emitToUsers(userIds, event, payload) {
  if (!io || userIds.length === 0) {
    return;
  }
  try {
    io.to(userIds.map(userRoom)).emit(event, payload);
  } catch (err) {
    logger.error({ err, event }, "Sending to users failed");
  }
}

// Tells a user's friends that they came online or went offline
async function sendFriendsPresence(userId, isOnline) {
  const friends = await prisma.friendship.findMany({
    where: { userId },
    select: { friendId: true },
  });
  emitToUsers(
    friends.map((f) => f.friendId),
    "presence:update",
    { userId, isOnline },
  );
}

// A socket is in at most one board's room: the board open in that tab
function boardRoom(boardId) {
  return `board:${boardId}`;
}

// What the others see of someone: never the email, as in boards.js
function publicUser({ id, username, displayUsername, image }) {
  return { id, username, displayUsername, image };
}

// Sends everyone in the board's room the full list of who is there.
// Someone with two tabs open on the board appears once.
async function sendPresence(boardId) {
  const sockets = await io.in(boardRoom(boardId)).fetchSockets();
  if (sockets.length === 0) {
    // Nobody left: the strokes are in the database, free the copy in memory.
    // Checked again in the queue, in case someone arrives meanwhile.
    await releaseStrokes(boardId, async () => {
      const now = await io.in(boardRoom(boardId)).fetchSockets();
      return now.length > 0;
    });
    return;
  }
  const users = new Map(
    sockets.map((s) => [s.data.user.id, publicUser(s.data.user)]),
  );
  io.to(boardRoom(boardId)).emit("board:presence", {
    boardId,
    users: [...users.values()],
  });
}

async function leaveBoard(socket) {
  const { boardId } = socket.data;
  if (!boardId) {
    return;
  }
  socket.data.boardId = undefined;
  socket.leave(boardRoom(boardId));
  await sendPresence(boardId);
}

// Takes the matching sockets out of the board's room and tells them why.
// userId undefined: every socket in the room.
async function kick(boardId, reason, userId) {
  const sockets = await io.in(boardRoom(boardId)).fetchSockets();
  for (const s of sockets) {
    if (userId === undefined || s.data.user.id === userId) {
      s.emit("board:kicked", { boardId, reason });
      s.data.boardId = undefined;
      s.leave(boardRoom(boardId));
    }
  }
  await sendPresence(boardId);
}

// Called by the routes once the database has changed. The database is what
// counts: a failure here is logged, the route still answers with success.

// A member was removed, or left from another tab: their tabs open on the
// board leave its room
export async function removeFromBoard(boardId, userId) {
  try {
    await kick(boardId, "MEMBER_REMOVED", userId);
  } catch (err) {
    logger.error(
      { err, boardId, userId },
      "Removing sockets from a board failed",
    );
  }
}

// The board was deleted: its strokes are forgotten, everyone in its room leaves
export async function closeBoard(boardId) {
  forgetStrokes(boardId);
  try {
    await kick(boardId, "BOARD_DELETED");
  } catch (err) {
    logger.error({ err, boardId }, "Closing a board's room failed");
  }
}
