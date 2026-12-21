# ReDeal

ReDeal is an in-person discount marketplace for Yangon, Myanmar. Local shops list surplus food and clearance goods. Buyers find deals, view the shop, and get directions for pickup. Set `APP_NAME` to change the displayed name.

## Local setup

Install [Node.js 26 LTS](https://nodejs.org/en/about/previous-releases), [pnpm 12](https://pnpm.io/installation), and [Docker with Compose](https://docs.docker.com/compose/install/). On macOS or Linux with nvm, run `nvm install` and `nvm use`. On Windows, install Node.js 26 and start Docker Desktop.

1. Create the local environment file.

   ```sh
   cp .env.example .env.local
   node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
   ```

   In PowerShell, use `Copy-Item .env.example .env.local`. Paste the generated value into `BETTER_AUTH_SECRET`. If you change the PostgreSQL credentials or port, update `DATABASE_URL` to match. Percent-encode special characters in credentials used in a connection URL.

2. Install dependencies and start PostgreSQL.

   ```sh
   pnpm install --frozen-lockfile
   docker compose --env-file .env.local up -d --wait
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

3. Open [http://localhost:3000](http://localhost:3000). Use that hostname consistently so Better Auth’s origin and session cookies match.

Compose binds PostgreSQL to `127.0.0.1:54329` by default and retains database data in a named volume. The development server runs on the host. `docker compose --env-file .env.local stop` stops the database and preserves its volume.

### Demo accounts

All demo accounts use the local-only password `ReDeal-demo-2026!`.

| Account                                   | Access                        |
| ----------------------------------------- | ----------------------------- |
| `admin@redeal.test`                       | Admin                         |
| `buyer@redeal.test`, `buyer2@redeal.test` | Buyers                        |
| `seller@redeal.test`                      | Pocket Oven Bakery, approved  |
| `seller2@redeal.test`                     | Green Corner Grocer, approved |
| `seller3@redeal.test`                     | Tea Leaf Café, approved       |
| `seller4@redeal.test`                     | Hlaing Pantry, pending        |

The seed blocks production and remote databases. Re-running it refreshes expiry timestamps on the demo listings without duplicating records or resetting decisions. Demo shop names, contact details, and addresses are fictional. [Demo photo sources and license](public/demo/SOURCES.md)

## Commands

| Command                                      | Use                                                             |
| -------------------------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                                   | Start Next.js in development                                    |
| `pnpm build`, `pnpm start`                   | Build and serve a production build locally                      |
| `pnpm lint`, `pnpm typecheck`, `pnpm format` | Check or format source files                                    |
| `pnpm test`                                  | Run Vitest business rule and image tests                        |
| `pnpm test:e2e`                              | Run the Playwright workflows against a dedicated local database |
| `pnpm db:generate`, `pnpm db:migrate`        | Generate and apply tracked SQL migrations                       |
| `pnpm db:seed`, `pnpm db:studio`             | Seed local demo data or open Drizzle Studio                     |
| `pnpm admin:create`                          | Create a new administrator with a unique email                  |

### Browser tests

Start the Compose database and create a dedicated test database once. Set the connection string for that database. Playwright applies migrations and seeds it before launching its workflows. The suite uses its own build directory and port 3100.

```sh
docker compose --env-file .env.local exec -T db sh -c 'createdb -U "$POSTGRES_USER" redeal_test'
pnpm exec playwright install chromium
E2E_DATABASE_URL=postgresql://redeal:redeal-local-only@127.0.0.1:54329/redeal_test pnpm test:e2e
```

In PowerShell, set `$env:E2E_DATABASE_URL = "postgresql://redeal:redeal-local-only@127.0.0.1:54329/redeal_test"` before running `pnpm test:e2e`. Adjust credentials and port if changed. The suite requires a loopback connection and a database name ending in `_test`.

### Creating an administrator

Supply `ADMIN_EMAIL` and a unique password of 16–128 characters in the environment of the one-off command. Use a secret manager or prompt for the password. This Bash example keeps it out of shell history.

```bash
read -r -p 'Administrator email: ' ADMIN_EMAIL
read -r -s -p 'Administrator password: ' ADMIN_PASSWORD
echo
ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" pnpm admin:create
unset ADMIN_EMAIL ADMIN_PASSWORD
```

In PowerShell 7.1+, use `$env:ADMIN_EMAIL = Read-Host "Administrator email"` and `$env:ADMIN_PASSWORD = Read-Host "Administrator password" -MaskInput`. Run `pnpm admin:create`, then run `Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD`.

The command uses Better Auth’s password hashing and inserts the user and credential account in one transaction. It rejects existing emails. For production, also set `NODE_ENV=production` and supply the direct database URL through `DATABASE_URL_UNPOOLED`. Keep administrator credentials out of the Vercel runtime environment.

## Application structure

- `src/app` contains public routes and the buyer, seller, and admin workspaces. Mutations use Server Actions, with Route Handlers for Better Auth and local images.
- `src/db/schema.ts` and `drizzle/` contain the PostgreSQL schema and versioned migrations. The same node-postgres driver connects to local PostgreSQL and pooled Neon.
- `src/lib/marketplace.ts` implements the shared listing visibility rule. PostgreSQL checks the expiry cutoff on every public query. Prices are whole MMK and timestamps use timezone-aware PostgreSQL columns. Date fields use Asia/Yangon.
- Shops use a supported subset of Yangon city townships. Coordinate ranges catch out-of-city pins, while admin review checks the pin against the address and township. Reviewed status means the shop details were reviewed. [MIMU Yangon township maps and Pcodes](https://themimu.info/states_regions/yangon)
- One seller owns one shop. Changes to shop identity, phone, or location require reapproval. Suspended sellers submit corrections from Shop settings. The shop stays suspended while an admin reviews the submitted revision. On reapproval or restoration, products that still meet visibility rules become available again. Product moderation and removal preserve records, and admin decisions are recorded.
- The storage module validates and decodes uploaded JPEG, PNG, or WebP images, strips image metadata when converting to WebP, and stores a generated reference. Local mode stores files in `.uploads/`. New Blob uploads use private storage. App photo routes check current publication eligibility for public views and session permissions for seller and admin views. Evidence photos have a separate admin-only route. Keep uploads limited to shop and product photos.
- Reports are private to the buyer who filed them and admins. The database prevents duplicate pending reports, and buyers can submit up to five reports per hour. Better Auth uses PostgreSQL-backed rate limits with Vercel’s forwarded IP header in production and a shared per-route bucket when running directly on localhost.

The shop-correction migration requires re-verification for existing suspended shops because their previous suspension policy was unrecorded. It flags inconsistent legacy product classifications for correction without changing their type, expiry, or listing status. Sellers can correct flagged listings in Manage products once their shop is approved.

## Publication, report evidence, and photo retention

Apply `pnpm db:migrate` before starting the updated app. The Batch 2 migration adds publication timestamps, optional report snapshots, and photo file records. It leaves old timestamps and report snapshots empty. Publications are recorded on qualifying changes and when eligible legacy records are served. Legacy records that were already unavailable and have no recorded publication cannot accept new reports. Reviewers see an explicit missing-snapshot message on older reports.

Admins can withdraw a photo from app routes without deleting it. **Admin → Photos** offers deliberate removal for unreferenced managed uploads. Active and inactive listings, shop profiles, staged corrections, and report snapshots all prevent deletion. The app retains snapshots for resolved and dismissed reports too. It performs no historical purge. The retention period for archived evidence remains a policy decision.

Existing public Blob objects stay in their original store. The app can proxy the known legacy photo format, but public Blob URLs already shared outside the app remain accessible independently of app withdrawal. Old browsers may also retain previously cached local bytes. A separate migration would inventory legacy references, copy approved assets to private Blob, verify the copies and evidence links, update references, and only then consider individually approved deletion of public originals. Existing files and objects have not been moved by the SQL migration. [Vercel Blob access controls](https://vercel.com/docs/vercel-blob/security), [Vercel private storage and caching](https://vercel.com/docs/vercel-blob/private-storage)

To run the browser suite against a production build, first configure the dedicated local test database as described above. For example, in Bash:

```sh
DATABASE_URL="$E2E_DATABASE_URL" REDEAL_DIST_DIR=.next-e2e pnpm build
E2E_PRODUCTION=1 pnpm test:e2e
```

Playwright stores uploads under `.uploads/e2e`. The production build needs the same Node.js version as development.

## Installed versions

| Tool                                      | Version                               |
| ----------------------------------------- | ------------------------------------- |
| Node.js                                   | 26.x LTS, verified locally on 26.15.0 |
| pnpm                                      | 12.4.2                                |
| PostgreSQL                                | 18                                    |
| Next.js / React                           | 16.5.3 / 19.3.1                       |
| TypeScript / Tailwind CSS                 | 6.0.3 / 4.3.5                         |
| Drizzle ORM / Drizzle Kit / node-postgres | 0.45.4 / 0.31.11 / 8.23.1             |
| Better Auth / Zod                         | 1.7.31 / 4.6.7                        |
| Lucide React / Sharp / Vercel Blob SDK    | 1.94.0 / 0.35.6 / 3.0.0               |
| ESLint / Prettier                         | 9.39.5 / 3.10.3                       |
| Vitest / Playwright                       | 5.1.2 / 1.66.1                        |

Dependencies are pinned in `package.json` and resolved in `pnpm-lock.yaml`. TypeScript 6.0 and ESLint 9 satisfy the current peer ranges of the Next.js lint plugins. [Next.js upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16)

## Deploy to Vercel and Neon

1. Create a Neon PostgreSQL 18 project. Copy its pooled connection string for web traffic and direct connection string for administrative commands. Preserve the SSL options supplied by Neon. [Neon PostgreSQL support](https://neon.com/docs/reference/compatibility), [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
2. In Vercel, import the Git repository with the Next.js preset. Select Node.js **26.x** in Project Settings. Set `ENABLE_EXPERIMENTAL_COREPACK=1` for the Vercel environments so the install uses the pinned pnpm 12.4.2 release. The build logs should show that pnpm version. [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Vercel package manager configuration](https://vercel.com/docs/package-managers)
3. Create a **private** Vercel Blob store and connect it to the project. Copy its read/write token to Vercel if the integration does not set it. Use a separate Blob store, Neon project or branch, and secrets for Preview. Configure a stable HTTPS preview URL if you plan to test authentication there. [Vercel Blob documentation](https://vercel.com/docs/vercel-blob)
4. Configure the Vercel environments.

   | Variable                | Value                                                           |
   | ----------------------- | --------------------------------------------------------------- |
   | `DATABASE_URL`          | Pooled Neon connection string                                   |
   | `BETTER_AUTH_URL`       | Full HTTPS origin for the environment                           |
   | `BETTER_AUTH_SECRET`    | Random secret of at least 32 characters, unique per environment |
   | `IMAGE_STORAGE_DRIVER`  | `blob`                                                          |
   | `BLOB_READ_WRITE_TOKEN` | Token for the connected Blob store                              |
   | `APP_NAME`              | Optional display name                                           |

5. From a trusted terminal, set `NODE_ENV=production` and inject `DATABASE_URL_UNPOOLED` with the direct Neon URL. Run `pnpm db:migrate` before deploying a release that needs schema changes. Use the same direct environment to run `pnpm admin:create` once. Migrations and seeding are separate from application builds and requests.
6. Deploy on Vercel. For production verification, sign in as the newly created administrator, register a seller, submit and approve the shop, and upload a test product photo. Check the public detail page, directions, and photo loading. Submit a report from a buyer account, review it, then suspend and restore the shop to verify visibility. Remove or hide any test listings when finished.
7. Before a public launch, connect an email delivery provider, enable email verification, and configure and test password reset with Better Auth. The MVP permits sign-in immediately after registration and has no password reset flow. Administrators should create accounts with addresses they control. [Better Auth email documentation](https://better-auth.com/docs/concepts/email)
