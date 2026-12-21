import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db";
import * as schema from "../db/schema";
import { roles } from "../data/options";
import { appName } from "./config";
import { name } from "./validation";

export const auth = betterAuth({
  appName,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
  },
  disabledPaths: ["/update-user", "/change-email"],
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
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: process.env.VERCEL ? ["x-forwarded-for"] : [],
    },
    useSecureCookies: process.env.BETTER_AUTH_URL?.startsWith("https://"),
  },
});
