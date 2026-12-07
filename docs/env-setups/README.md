# CaptainHub environment examples

Choose a profile and copy its example to `.env` at the repository root, beside `package.json`. The app reads that one file. Keep a backup of an existing `.env` before switching. Fill and save the real credentials only in `.env` or your host's environment settings.

| Profile | Database | Storage | Start with |
| --- | --- | --- | --- |
| [01 Local without AI](01-local-no-ai.env.example) | SQLite | Local files | npm |
| [02 Local with OpenAI](02-local-openai.env.example) | SQLite | Local files | npm |
| [03 Local with offline Whisper](03-local-offline-whisper.env.example) | SQLite | Local files | npm |
| [04 Docker Desktop](04-docker-local.env.example) | Bundled PostgreSQL | Docker volume | Docker Compose |
| [05 Local app with Supabase](05-local-supabase.env.example) | Supabase PostgreSQL | Local files | npm |
| [06 Production SaaS with Docker and Supabase](06-saas-docker-supabase.env.example) | Supabase PostgreSQL | Cloudflare R2 | Docker Compose |

For example, on Windows PowerShell, run this from the repo root for profile 02. Change the filename to choose another profile. The guard keeps your existing `.env` if there is one.

```powershell
if (-not (Test-Path .env)) { Copy-Item docs/env-setups/02-local-openai.env.example .env }
notepad .env
```

## Where to get the values

| Setting | Where to get it |
| --- | --- |
| `BETTER_AUTH_SECRET` | Run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` on your machine. Generate it once and keep it across restarts. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud Console → Google Auth Platform → Clients → create a **Web application** client. Add the exact redirect URI, for example `http://127.0.0.1:3000/api/auth/callback/google`. For production use your public HTTPS origin followed by `/api/auth/callback/google`. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server) |
| `ADMIN_EMAIL` | Use the verified Google account that should have admin access and unlimited credits. Blank disables admin access in these examples. |
| `OPENAI_API_KEY` | Create a secret key for a project with API billing. Keep the model settings from the example. [OpenAI API keys](https://platform.openai.com/api-keys) |
| `DATABASE_URL` for Supabase | Supabase project → **Connect** → **Session pooler** on port 5432. Direct also works if the server can reach it. This repo uses one URL for Prisma and migrations. [Supabase Prisma setup](https://supabase.com/docs/guides/database/prisma) |
| `POSTGRES_PASSWORD`, `RABBITMQ_PASSWORD`, `REDIS_PASSWORD` | Generate a different random hex value for each using the command for the auth secret. Compose builds the service connection URLs from them. |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | In Cloudflare R2, create a private bucket and a bucket-scoped **Object Read & Write** token. Copy the account ID, bucket name, access key ID, and secret access key. `R2_SSEC_KEY` can stay blank unless you enable customer-key encryption. [R2 credentials](https://developers.cloudflare.com/r2/api/tokens/) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Leave blank until billing is needed. Generate API keys in Razorpay and use a separate secret you choose for the `payment.captured` webhook at `https://your-domain/api/billing/webhook`. Test with test keys first. [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys) · [Webhooks](https://razorpay.com/docs/payments/dashboard/account-settings/webhooks) |

## Run profiles 01, 02, or 03 with npm

Install Node.js 22.12 or newer and put FFmpeg and ffprobe on PATH. Use Chrome or Chromium for animated exports. Run all npm commands in the repository root.

```powershell
npm.cmd ci
npm.cmd run db:setup
npm.cmd run dev
```

Open [CaptainHub locally](http://127.0.0.1:3000). Profiles 01 and 03 leave OpenAI blank. Profile 01 supports manual editing and SRT import. Profile 03 needs a local whisper.cpp executable and multilingual GGML model. It supports offline transcription. Translation to a different language needs OpenAI. Real uploads and saved projects require Google sign-in.

## Run profile 04 with Docker Desktop

```powershell
docker compose build api
docker compose up -d
docker compose logs -f api
```

The containers install dependencies and apply PostgreSQL migrations. Open [CaptainHub locally](http://127.0.0.1:3000). If port 3000 is busy, change `PUBLIC_PORT` and the port in `BETTER_AUTH_URL` together, and register the matching Google redirect URI.

## Run profile 05 with Supabase and npm

Create a schema for CaptainHub in the Supabase SQL Editor.

```sql
CREATE SCHEMA IF NOT EXISTS captainhub;
```

Keep the schema outside the Supabase Data API's exposed schemas. Use a database user that can create and alter tables in that schema. Copy your Supabase connection string into `DATABASE_URL` and add `?sslmode=require&schema=captainhub`. If the URL already has a query string, append the missing parameters with `&`. Use the database password from Supabase. URL-encode special characters in the password.

```powershell
npm.cmd ci
npm.cmd run db:generate:postgres
npm.cmd run db:deploy:postgres
npm.cmd run dev
```

This connects to a separate database. Existing SQLite projects and accounts require a data migration to appear there. Google sign-in still uses Better Auth.

## Run profile 06 on a production Docker host

Prepare the Supabase schema and connection string as in profile 05. Set `BETTER_AUTH_URL` to your real public HTTPS origin, configure your reverse proxy to forward to the host's loopback `PUBLIC_PORT`, and fill the R2 credentials before starting. Keep `TRUST_PROXY=1` only when there is exactly one trusted proxy in front of CaptainHub.

```sh
docker compose -f compose.yaml -f compose.supabase.yaml build api
docker compose -f compose.yaml -f compose.supabase.yaml up -d
docker compose -f compose.yaml -f compose.supabase.yaml logs -f api migrate captions render
```

The override starts RabbitMQ, Redis, the migration task, the API, and both workers. All four app services use the Supabase URL. Leave the `bundled-postgres` profile inactive. The base Compose file still requires a value for `POSTGRES_PASSWORD` during configuration. Start Razorpay checkout testing with a regular Google account because admins have unlimited credits.
