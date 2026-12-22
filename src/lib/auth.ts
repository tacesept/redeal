import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { after } from "next/server";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db";
import * as schema from "../db/schema";
import { roles } from "../data/options";
import { appName } from "./config";
import { email, name } from "./validation";
import { authPath } from "./auth-return";
import { authEmail } from "./email";
import { runtimeEnvironment } from "./environment";

function buildAuth() {
  const { origin, secret, smtp } = runtimeEnvironment(process.env);
  const send = authEmail(smtp);
  function verificationLink(url: string) {
    const link = new URL(url);
    const callback = URL.parse(
      link.searchParams.get("callbackURL") ?? "",
      origin,
    );
    const returnTo =
      callback?.origin === origin && callback.pathname === "/login"
        ? callback.searchParams.get("returnTo")
        : null;
    link.searchParams.set(
      "callbackURL",
      authPath("/login?verified=1", returnTo),
    );
    return link.href;
  }

  return betterAuth({
    appName,
    secret,
    baseURL: origin,
    trustedOrigins: [origin],
    logger: { disabled: true },
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      autoSignIn: false,
      resetPasswordTokenExpiresIn: 30 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const link = new URL(url);
        link.searchParams.set("callbackURL", "/reset-password");
        await send(
          user.email,
          `Reset your ${appName} password`,
          `Use this link to reset your password within 30 minutes. If you did not request this, you can ignore this email.

${link.href}`,
        );
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await send(
          user.email,
          `Verify your ${appName} email`,
          `Use this link to verify your email within one hour. If you did not request this, you can ignore this email.

${verificationLink(url)}`,
        );
      },
    },
    disabledPaths: ["/update-user", "/change-email"],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const { role, name: owner, email: address } = ctx.body ?? {};
          if (role !== undefined && role !== "BUYER" && role !== "SELLER") {
            throw new APIError("BAD_REQUEST", {
              message: "Choose a buyer or seller account.",
            });
          }
          if (
            !name.safeParse(owner).success ||
            !email.safeParse(address).success
          ) {
            throw new APIError("BAD_REQUEST", {
              message: "Check your name and email.",
            });
          }
        }
        if (
          ctx.method === "GET" &&
          (ctx.path === "/verify-email" ||
            ctx.path === "/reset-password/:token")
        ) {
          const callback = ctx.query?.callbackURL;
          const expected =
            ctx.path === "/verify-email" ? "/login" : "/reset-password";
          const target =
            typeof callback === "string" && callback.startsWith("/")
              ? URL.parse(callback, origin)
              : null;
          if (
            !target ||
            target.origin !== origin ||
            target.pathname !== expected ||
            target.hash
          ) {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid authentication callback.",
            });
          }
        }
      }),
    },
    user: {
      additionalFields: {
        role: {
          type: [...roles],
          required: false,
          defaultValue: "BUYER",
          input: true,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (newUser) => {
            if (
              newUser.role &&
              newUser.role !== "BUYER" &&
              newUser.role !== "SELLER"
            ) {
              throw new APIError("BAD_REQUEST", {
                message: "Choose a buyer or seller account.",
              });
            }
            const validatedName = name.safeParse(newUser.name);
            if (!validatedName.success || newUser.email.length > 254) {
              throw new APIError("BAD_REQUEST", {
                message: "Check your name and email.",
              });
            }
            return {
              data: {
                ...newUser,
                name: validatedName.data,
                image: null,
                role: newUser.role ?? "BUYER",
              },
            };
          },
        },
        update: {
          before: async (updates) => {
            const data = { ...updates };
            delete data.role;
            return { data };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-up/email": { window: 60, max: 5 },
        "/sign-in/email": { window: 60, max: 10 },
        "/send-verification-email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 5 },
        "/reset-password": { window: 60, max: 10 },
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: process.env.VERCEL ? ["x-forwarded-for"] : [],
      },
      useSecureCookies: origin.startsWith("https://"),
      backgroundTasks: { handler: (task) => after(() => task) },
    },
  });
}

let auth: ReturnType<typeof buildAuth> | undefined;

export function getAuth() {
  return (auth ??= buildAuth());
}
