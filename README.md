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

2. Install dependencies and start PostgreSQL and Mailpit.

   ```sh
   pnpm install --frozen-lockfile
   docker compose --env-file .env.local up -d --wait
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

3. Open [http://localhost:3000](http://localhost:3000). Use that hostname consistently so Better Auth’s origin and session cookies match.

Compose binds PostgreSQL to `127.0.0.1:54329` and Mailpit to SMTP port `1025` and web port `8025`. The database and captured email use named volumes. The development server runs on the host. `docker compose --env-file .env.local stop` stops both services and preserves their volumes. If you change `MAILPIT_SMTP_PORT`, use the same port in `SMTP_PORT`. [Mailpit configuration](https://mailpit.axllent.org/docs/configuration/runtime-options/)

### Test verification and password recovery locally

1. Register a buyer or seller with a fresh address such as `local-buyer@redeal.test`. Open the [Mailpit inbox](http://127.0.0.1:8025) and follow the verification link. Sign in after verification. New sellers can then register their shop.
2. To verify an older account or replace an expired link, choose **Resend verification email** from the sign-in page. Verification links expire after one hour. Existing accounts with unverified email must verify before they can use protected pages and actions.
3. On the sign-in page, choose **Forgot password?** and enter your address. Open the password reset link from Mailpit. It expires after 30 minutes and works once. A successful reset signs out previous sessions. Sign in with the new password.
4. To check the reporting flow as a guest, open a deal or shop and choose **Sign in to report**. Signing in as a buyer returns you to that page. Buyer registration and verification also preserve the report destination.

Local SMTP accepts only a loopback host. Mailpit captures messages locally. Registration, resend, and recovery use generic responses. Keep captured messages private because they contain active links. [Better Auth email and password flows](https://better-auth.com/docs/authentication/email-password)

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

The seed blocks production and remote databases. It creates the documented demo accounts as verified fixtures. If an older fixture is unverified, seeding checks its known demo identity and password before verifying it. Re-running the seed refreshes demo expiry timestamps without duplicating records or resetting decisions. Demo shop names, contact details, and addresses are fictional. [Demo photo sources and license](public/demo/SOURCES.md)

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

Start PostgreSQL and Mailpit through Compose and create a dedicated test database once. Set the connection string for that database. Playwright applies migrations and seeds it before launching its workflows. The suite uses its own build directory and port 3100. It reads synthetic email from the local Mailpit API. Use a separate Compose project with different database and Mailpit ports when isolating the entire test run from your usual development data.

```sh
docker compose --env-file .env.local exec -T db sh -c 'createdb -U "$POSTGRES_USER" redeal_test'
pnpm exec playwright install chromium
E2E_DATABASE_URL=postgresql://redeal:redeal-local-only@127.0.0.1:54329/redeal_test pnpm test:e2e
```

In PowerShell, set `$env:E2E_DATABASE_URL = "postgresql://redeal:redeal-local-only@127.0.0.1:54329/redeal_test"` before running `pnpm test:e2e`. Adjust credentials and ports as needed. The suite requires a loopback connection and a database name ending in `_test`. It uses `MAILPIT_SMTP_PORT` and `MAILPIT_UI_PORT` from `.env.local` for the same Compose project.

To test the production build locally, use the configured loopback database and Mailpit.

```sh
REDEAL_DIST_DIR=.next-e2e pnpm build
E2E_PRODUCTION=1 pnpm test:e2e
```

In PowerShell, set `$env:REDEAL_DIST_DIR = ".next-e2e"` before the build and `$env:E2E_PRODUCTION = "1"` before running the tests. Playwright stores uploads under `.uploads/e2e` and disables traces for credential flows.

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

The command uses Better Auth’s password hashing and inserts the user and credential account in one transaction. It rejects existing emails. For production, also set `NODE_ENV=production` and supply the direct database URL through `DATABASE_URL_UNPOOLED`. Keep administrator credentials out of the Vercel runtime environment. The new administrator starts unverified. Request a verification link on the sign-in page and open it in the administrator’s inbox.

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

Batch 3 uses the existing Better Auth verification flag and token tables. Run the repository’s tracked migrations when setting up or upgrading a database. Batch 3 adds no migration and does not update verification status for existing real accounts.

## Installed versions

| Tool                                      | Version                               |
| ----------------------------------------- | ------------------------------------- |
| Node.js                                   | 26.x LTS, verified locally on 26.15.0 |
| pnpm                                      | 12.4.2                                |
| PostgreSQL                                | 18                                    |
| Next.js / React                           | 16.5.3 / 19.3.1                       |
| TypeScript / Tailwind CSS                 | 6.0.3 / 4.3.5                         |
| Drizzle ORM / Drizzle Kit / node-postgres | 0.45.4 / 0.31.11 / 8.23.1             |
| Mailpit / Nodemailer                      | 1.35.1 / 10.6.8                       |
| Better Auth / Zod                         | 1.7.31 / 4.6.7                        |
| Lucide React / Sharp / Vercel Blob SDK    | 1.94.0 / 0.35.6 / 3.0.0               |
| ESLint / Prettier                         | 9.39.5 / 3.10.3                       |
| Vitest / Playwright                       | 5.1.2 / 1.66.1                        |

Dependencies are pinned in `package.json` and resolved in `pnpm-lock.yaml`. TypeScript 6.0 and ESLint 9 satisfy the current peer ranges of the Next.js lint plugins. [Next.js upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16)

## Deploy to Vercel and Neon

1. Create a Neon PostgreSQL 18 project. Copy its pooled connection string for web traffic and direct connection string for administrative commands. Preserve the SSL options supplied by Neon. [Neon PostgreSQL support](https://neon.com/docs/reference/compatibility), [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
2. In Vercel, import the Git repository with the Next.js preset. Select Node.js **26.x** in Project Settings. Set `ENABLE_EXPERIMENTAL_COREPACK=1` for the Vercel environments so the install uses the pinned pnpm 12.4.2 release. The build logs should show that pnpm version. [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Vercel package manager configuration](https://vercel.com/docs/package-managers)
3. Create a **private** Vercel Blob store and connect it to the project. Set `BLOB_STORE_ID` and enable Vercel OIDC, or set `BLOB_READ_WRITE_TOKEN` for that private store. The SDK obtains the platform-issued OIDC token at runtime. The application uses private Blob operations and serves images through its access-controlled routes. Use separate Blob stores, Neon branches or projects, and secrets for Preview and Production. Use a stable HTTPS preview origin for testing authentication. [Vercel Blob SDK credentials](https://vercel.com/docs/vercel-blob/using-blob-sdk), [Vercel private Blob](https://vercel.com/docs/vercel-blob/private-storage)
4. Configure an SMTP provider and verify the sender domain with that provider. Use authenticated SMTP when required. Configure the provider’s SPF and DKIM records and use a sender address on the verified domain. [Nodemailer SMTP settings](https://nodemailer.com/smtp)
5. Set the runtime environment variables separately for Preview and Production.

   | Variable                     | Value                                                                   |
   | ---------------------------- | ----------------------------------------------------------------------- |
   | `DATABASE_URL`               | Pooled Neon connection string with TLS                                  |
   | `BETTER_AUTH_URL`            | Canonical HTTPS origin for the environment                              |
   | `BETTER_AUTH_SECRET`         | Random secret of at least 32 characters, unique per environment         |
   | `IMAGE_STORAGE_DRIVER`       | `blob`                                                                  |
   | `BLOB_STORE_ID`              | Private store ID when using Vercel OIDC                                 |
   | `BLOB_READ_WRITE_TOKEN`      | Private store token when using read-write credentials                   |
   | `SMTP_HOST`                  | SMTP provider hostname                                                  |
   | `SMTP_PORT`                  | Provider port. Defaults to `587` for STARTTLS or `465` for implicit TLS |
   | `SMTP_SECURITY`              | `starttls` or `tls`. Defaults to `starttls`                             |
   | `EMAIL_FROM`                 | Verified sender mailbox, such as `no-reply@your-domain.com`             |
   | `SMTP_USER`, `SMTP_PASSWORD` | Set both when the provider requires SMTP authentication                 |
   | `APP_NAME`                   | Optional display name                                                   |

   The application validates these settings on server runtime paths. The build can compile without connecting to a database or email provider. Auth trusts the configured canonical origin and uses secure cookies over HTTPS. Keep `BETTER_AUTH_TRUSTED_ORIGINS` unset. Keep SMTP, Blob, database and auth secrets in server environment variables.

6. From a trusted terminal, set `NODE_ENV=production` and inject `DATABASE_URL_UNPOOLED` with the target environment’s direct Neon URL. Run `pnpm db:migrate` before serving the release. Run `pnpm admin:create` once against the same database. Keep the direct URL and initial admin credentials scoped to these commands.
7. Deploy on Vercel when approved. Verify and sign in with the first administrator’s mailbox. Check buyer and seller verification, resend and password recovery, shop approval, a product photo upload to private Blob, public deal and directions links, reporting, and shop suspension and restoration. Review mail delivery and confirm that your hosting and email monitoring do not capture active verification or recovery links.

### Remaining launch checks

Provider delivery, TLS on the deployed origin, pooled Neon queries and private Blob access require a real hosted smoke test. SMTP configuration is validated locally and delivery failures are logged as a generic warning. The local checks use PostgreSQL and Mailpit. Each hosted environment needs working SMTP delivery before users can verify or recover their accounts. Evidence retention and any migration or deletion of legacy public Blob objects remain separate decisions.
