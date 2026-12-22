import { z } from "zod";

type Env = Record<string, string | undefined>;

function invalid(setting: string, requirement: string): never {
  throw new Error(`${setting} ${requirement}.`);
}

function url(value: string | undefined, setting: string) {
  if (!value || value !== value.trim()) invalid(setting, "must be a valid URL");
  try {
    return new URL(value);
  } catch {
    return invalid(setting, "must be a valid URL");
  }
}

export const isLoopback = (host: string) =>
  ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host.toLowerCase());

function isVercel(env: Env) {
  return (
    env.VERCEL === "1" ||
    env.VERCEL_ENV === "production" ||
    env.VERCEL_ENV === "preview"
  );
}

function hosted(env: Env) {
  if (isVercel(env)) return true;
  const origin = URL.parse(env.BETTER_AUTH_URL ?? "");
  return origin !== null && !isLoopback(origin.hostname);
}

export function databaseUrl(env: Env) {
  const database = url(env.DATABASE_URL, "DATABASE_URL");
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !database.username ||
    !database.password ||
    database.pathname.length < 2 ||
    database.hash
  ) {
    invalid(
      "DATABASE_URL",
      "must include a PostgreSQL host, user, password and database",
    );
  }
  if (hosted(env)) {
    if (
      !/^[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/.test(database.hostname) ||
      !["require", "verify-full"].includes(
        database.searchParams.get("sslmode") ?? "",
      ) ||
      database.searchParams.has("host")
    ) {
      invalid(
        "DATABASE_URL",
        "must use the TLS-enabled pooled Neon connection in hosted environments",
      );
    }
  } else if (
    !isLoopback(database.hostname) ||
    database.searchParams.has("host")
  ) {
    invalid("DATABASE_URL", "must use a loopback database locally");
  }
  return database.toString();
}

export function storageConfig(env: Env) {
  const driver = env.IMAGE_STORAGE_DRIVER ?? (isVercel(env) ? "blob" : "local");
  if (driver !== "local" && driver !== "blob") {
    invalid("IMAGE_STORAGE_DRIVER", "must be local or blob");
  }
  if (hosted(env) && driver !== "blob") {
    invalid("IMAGE_STORAGE_DRIVER", "must be blob in hosted environments");
  }
  if (driver === "local") return { driver } as const;

  const token = env.BLOB_READ_WRITE_TOKEN;
  const storeId = env.BLOB_STORE_ID;
  if (token && !/^vercel_blob_rw_[a-z\d]+_[a-z\d]+$/i.test(token)) {
    invalid("BLOB_READ_WRITE_TOKEN", "must be a Vercel Blob read-write token");
  }
  if (storeId && !/^store_[a-z\d]+$/i.test(storeId)) {
    invalid("BLOB_STORE_ID", "must be a Vercel Blob store ID");
  }
  const oidcConfigured = storeId && (isVercel(env) || env.VERCEL_OIDC_TOKEN);
  if (!token && !oidcConfigured) {
    invalid(
      "Blob storage",
      "requires Vercel OIDC with BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN",
    );
  }
  return { driver } as const;
}

export function runtimeEnvironment(env: Env) {
  const origin = url(env.BETTER_AUTH_URL, "BETTER_AUTH_URL");
  const isHosted = hosted(env);
  if (
    (!isHosted && !["http:", "https:"].includes(origin.protocol)) ||
    (isHosted &&
      (origin.protocol !== "https:" || isLoopback(origin.hostname))) ||
    origin.origin === "null" ||
    origin.username ||
    origin.password ||
    origin.href !== `${origin.origin}/`
  ) {
    invalid(
      "BETTER_AUTH_URL",
      isHosted
        ? "must be a public HTTPS origin"
        : "must be a loopback HTTP or HTTPS origin",
    );
  }
  if (
    env.BETTER_AUTH_TRUSTED_ORIGINS &&
    env.BETTER_AUTH_TRUSTED_ORIGINS !== origin.origin
  ) {
    invalid(
      "BETTER_AUTH_TRUSTED_ORIGINS",
      "must be unset or match BETTER_AUTH_URL",
    );
  }
  const secret = env.BETTER_AUTH_SECRET;
  if (
    !secret ||
    secret !== secret.trim() ||
    secret.length < 32 ||
    new Set(secret).size < 12 ||
    /replace|change.?me|placeholder|default|password|local.?only|example|your.?secret/i.test(
      secret,
    )
  ) {
    invalid(
      "BETTER_AUTH_SECRET",
      "must be a randomly generated secret of at least 32 characters",
    );
  }
  databaseUrl(env);
  storageConfig(env);

  const host = env.SMTP_HOST ?? (isHosted ? "" : "127.0.0.1");
  const security = env.SMTP_SECURITY ?? (isHosted ? "starttls" : "none");
  const port = Number(
    env.SMTP_PORT ?? (security === "tls" ? 465 : isHosted ? 587 : 1025),
  );
  const from = env.EMAIL_FROM ?? (isHosted ? "" : "no-reply@redeal.test");
  const user = env.SMTP_USER;
  const password = env.SMTP_PASSWORD;

  if (
    !host ||
    (isHosted
      ? !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i.test(host) ||
        /\.(localhost|local|test|invalid|example)$/i.test(host) ||
        isLoopback(host)
      : !isLoopback(host))
  ) {
    invalid(
      "SMTP_HOST",
      isHosted
        ? "must name a hosted SMTP provider"
        : "must name a loopback SMTP server",
    );
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    invalid("SMTP_PORT", "must be a valid TCP port");
  if (!(
    security === "starttls" ||
    security === "tls" ||
    (!isHosted && security === "none")
  ))
    invalid(
      "SMTP_SECURITY",
      isHosted ? "must be starttls or tls" : "must be none, starttls or tls",
    );
  if (
    !z.email().max(254).safeParse(from).success ||
    (isHosted && /\.(localhost|local|test|invalid|example)$/i.test(from))
  ) {
    invalid(
      "EMAIL_FROM",
      "must be a valid sender address for the selected environment",
    );
  }
  if (Boolean(user) !== Boolean(password)) {
    invalid(
      "SMTP_USER and SMTP_PASSWORD",
      "must both be set when SMTP authentication is required",
    );
  }
  return {
    origin: origin.origin,
    secret,
    smtp: {
      host,
      port,
      from,
      security,
      auth: user && password ? { user, pass: password } : undefined,
    },
  };
}
