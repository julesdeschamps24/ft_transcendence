import { randomBytes } from "node:crypto";
import { prisma } from "./db.js";

// A GitHub login has 1 to 39 letters, digits or hyphens. Our usernames
// have 3 to 30 letters, digits, _ or . and are unique in lowercase.
const MAX_LENGTH = 30;
const SUFFIX_LENGTH = 5; // "_" and 4 random characters
const TRIES = 5;

function randomSuffix() {
  return `_${randomBytes(4).toString("hex").slice(0, SUFFIX_LENGTH - 1)}`;
}

async function isTaken(username) {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true },
  });
  return user !== null;
}

// The fields Better Auth saves when someone signs up with GitHub. The
// username is the GitHub login made valid, with a random suffix when it is
// already taken. Only used on the first sign-in: later ones keep the user
// as it is. The avatar stays the default one, as for a password sign-up.
export async function githubProfileToUser(profile) {
  let base = String(profile.login).replace(/[^a-zA-Z0-9_.]/g, "_");
  if (base.length < 3) {
    base = `${base}_gh`;
  }
  base = base.slice(0, MAX_LENGTH);
  let candidate = base;
  for (let i = 0; i < TRIES && (await isTaken(candidate)); i++) {
    candidate = base.slice(0, MAX_LENGTH - SUFFIX_LENGTH) + randomSuffix();
  }
  return {
    username: candidate.toLowerCase(),
    displayUsername: candidate,
    name: candidate,
    image: null,
  };
}
