import { fromNodeHeaders } from "better-auth/node";
import { Server } from "socket.io";
import { auth } from "./auth.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

// The site as the browser sees it: a socket opened from another site is refused
const siteOrigin = new URL(env.BETTER_AUTH_URL).origin;

// Socket.IO on the API's HTTP server, under /socket.io/.
// Express keeps answering every other path.
export function createRealtime(server) {
  const io = new Server(server, {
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
    socket.on("disconnect", (reason) => {
      log.info({ reason }, "Socket disconnected");
    });
  });

  return io;
}
