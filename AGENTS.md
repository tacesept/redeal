# ReDeal conventions

- Use Node.js 26 and pnpm. Run PostgreSQL 18 with Compose locally.
- Prefer Server Components and validate Server Action inputs with Zod. Check the session, role, ownership, and mutable status on the server.
- Share public product visibility queries across browse, detail, and report entry points.
- Store integer MMK prices and timezone-aware timestamps. Display dates and interpret form times in Asia/Yangon.
- Generate Drizzle migrations for schema changes. Apply production migrations separately with a direct connection.
- Keep secrets, generated builds, uploaded files, and test output out of Git.
- Run lint, typecheck, unit tests, and relevant browser tests before shipping.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
