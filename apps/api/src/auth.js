import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins/two-factor";
import { username } from "better-auth/plugins/username";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { githubProfileToUser } from "./github.js";
import { logger } from "./logger.js";

const BIO_MAX_LENGTH = 160;

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  // Address of the site as the browser sees it
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // Password of 8 to 128 characters, hashed with scrypt.
  // Account creation does not open a session; the user signs in separately.
  emailAndPassword: { enabled: true, autoSignIn: false },
  // Sign-in with GitHub, when .env has its keys. GitHub sends the browser
  // back to <BETTER_AUTH_URL>/api/auth/callback/github: the callback URL of
  // the GitHub OAuth App. A GitHub account whose email already belongs to a
  // password account is refused (account_not_linked): Better Auth only links
  // them when that email is verified, and we never verify emails.
  socialProviders: env.GITHUB_CLIENT_ID
    ? {
        github: {
          clientId: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
          mapProfileToUser: githubProfileToUser,
        },
      }
    : {},
  // A short text shown on the profile, changed with /update-user.
  // Checked in the hook below.
  user: {
    additionalFields: {
      bio: { type: "string", required: false },
    },
  },
  plugins: [
    // Unique username: 3 to 30 letters, digits, _ or .
    username(),
    // Optional 2FA with an authenticator app (TOTP, 6 digits, 30 s) and
    // 10 single-use backup codes. Enabling and disabling ask the password.
    // Once enabled, a password sign-in answers { twoFactorRedirect: true }
    // and opens the session only after /two-factor/verify-totp or
    // /two-factor/verify-backup-code.
    twoFactor({ issuer: "ft_transcendence" }),
  ],
  hooks: {
    // Runs before the username plugin's own checks, on every auth route.
    // Only sign-up and profile changes write user fields.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email" && ctx.path !== "/update-user") {
        return;
      }
      const body = ctx.body ?? {};
      // The username plugin accepts a sign-up without username, then the
      // insert fails on the required column. Refuse it first, clearly.
      if (ctx.path === "/sign-up/email" && !body.username) {
        throw new APIError("BAD_REQUEST", {
          code: "USERNAME_REQUIRED",
          message: "Username is required",
        });
      }
      // The plugin only checks a username that is a string: anything else
      // reaches the database and fails there with a 500
      if (body.username !== undefined && typeof body.username !== "string") {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_USERNAME",
          message: "Username is invalid",
        });
      }
      // Better Auth saves image as sent, and other users see it.
      // Avatars will get their own upload route.
      if (body.image !== undefined) {
        throw new APIError("BAD_REQUEST", {
          code: "IMAGE_NOT_ALLOWED",
          message: "Image cannot be set here",
        });
      }
      // Better Auth only checks that bio is a string
      if (body.bio !== undefined) {
        if (typeof body.bio !== "string") {
          throw new APIError("BAD_REQUEST", {
            code: "INVALID_BIO",
            message: "Bio must be text",
          });
        }
        body.bio = body.bio.trim();
        if (body.bio.length > BIO_MAX_LENGTH) {
          throw new APIError("BAD_REQUEST", {
            code: "BIO_TOO_LONG",
            message: `Bio is ${BIO_MAX_LENGTH} characters at most`,
          });
        }
      }
      // name and displayUsername are saved as sent too, any length, and
      // others see displayUsername: both are copies of the username.
      // The plugin edits ctx.body the same way.
      delete body.name;
      delete body.displayUsername;
      if (body.username !== undefined) {
        body.name = body.username;
        body.displayUsername = body.username;
      }
    }),
  },
  // Better Auth messages go through pino, like the rest of the API.
  // pino only prints the stack of an error passed as err.
  logger: {
    log: (level, message, ...args) => {
      const [first] = args;
      logger[level](
        first instanceof Error ? { err: first } : { args },
        message,
      );
    },
  },
});
