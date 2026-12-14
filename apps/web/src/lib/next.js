// Coming back after signing in: the sign-in pages read ?next=<path> and go
// there once signed in, instead of the home page.

// The page to go back to. Only a path of this site: "//other.site" or a
// full address would send the user to another site after signing in.
export function nextFrom(params) {
  const next = params.get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

// A link to a sign-in page that comes back to `next` afterwards
export function withNext(to, next) {
  if (!next || next === "/") return to;
  return `${to}?next=${encodeURIComponent(next)}`;
}
