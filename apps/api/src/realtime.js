import { fromNodeHeaders } from "better-auth/node";
import { Server } from "socket.io";
import { z } from "zod";
import { auth } from "./auth.js";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

// The site as the browser sees it: a socket opened from another site is refused
const siteOrigin = new URL(env.BETTER_AUTH_URL).origin;

// Set by createRealtime. Kept here for the routes that change a board's
// members (see removeFromBoard and closeBoard).
let io;

const joinPayload = z.object({ boardId: z.uuid() });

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
          select: { board: { select: { id: true, title: true } } },
        });
        if (!membership) {
          return ack({ error: "BOARD_NOT_FOUND" });
        }
        if (socket.data.boardId !== boardId) {
          await leaveBoard(socket);
          socket.data.boardId = boardId;
          socket.join(boardRoom(boardId));
        }
        ack({ board: membership.board });
        await sendPresence(boardId);
      } catch (err) {
        log.error({ err }, "Joining a board failed");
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

// The board was deleted: everyone in its room leaves
export async function closeBoard(boardId) {
  try {
    await kick(boardId, "BOARD_DELETED");
  } catch (err) {
    logger.error({ err, boardId }, "Closing a board's room failed");
  }
}
