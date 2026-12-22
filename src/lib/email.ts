import nodemailer from "nodemailer";
import type { runtimeEnvironment } from "./environment";

export function authEmail(
  config: ReturnType<typeof runtimeEnvironment>["smtp"],
) {
  const transport = nodemailer.createTransport({
    host: config.host === "[::1]" ? "::1" : config.host,
    port: config.port,
    auth: config.auth,
    secure: config.security === "tls",
    requireTLS: config.security === "starttls",
    ignoreTLS: config.security === "none",
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return async function send(to: string, subject: string, text: string) {
    try {
      await transport.sendMail({ from: config.from, to, subject, text });
    } catch {
      console.warn(
        "Unable to deliver authentication email. Check SMTP configuration.",
      );
    }
  };
}
