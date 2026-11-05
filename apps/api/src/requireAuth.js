import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.js";

// Lets a request through only with a valid session cookie. The route then
// finds the signed-in user in req.user and the session in req.session.
// Usage: app.get("/api/something", requireAuth, (req, res) => ...)
export async function requireAuth(req, res, next) {
  const result = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
    // Only reads the session. Extending it here would not send the new
    // cookie back, so the browser would drop it at the old date.
    // /api/auth/get-session, called by the front, extends it.
    query: { disableRefresh: true },
  });
  if (!result) {
    return res.status(401).json({ error: "UNAUTHENTICATED" });
  }
  req.user = result.user;
  req.session = result.session;
  next();
}
