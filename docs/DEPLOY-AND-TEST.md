# CaptainHub deployment and offline testing

Use **Part A** on your Windows laptop. Use **Part B** on the Hetzner server. Run commands from the CaptainHub folder containing `package.json` unless a step says otherwise.

## Part A — Test locally on Windows

### 1. Install the local dependencies

Install Node.js 22.12 or later, FFmpeg with `ffprobe`, and Chrome or Chromium before disconnecting the laptop. In the VS Code or Antigravity PowerShell terminal, run:

```powershell
node --version
ffmpeg -version
ffprobe -version
npm.cmd ci
```

Use **Python + ONNX Runtime** if you want to test text behind a person. Download its dependencies while online:

```powershell
python -m pip install numpy onnxruntime
```

The person segmentation model is bundled at `models/pphumanseg/person.onnx`. If Python is outside PATH, set `FOREGROUND_PYTHON_PATH` to its executable in `.env`.

### 2. Configure a local profile

For manual captions and MP4 exports, start with the [local profile without AI](env-setups/01-local-no-ai.env.example). If your GitHub checkout has no `docs/env-setups` folder, use the provided environment-setup ZIP or start with `.env.example` and set the values below.

```powershell
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
}
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
notepad .env
```

Edit the existing entries in `.env`. Keep your current auth secret if you want your local sessions to stay valid.

```dotenv
NODE_ENV=development
PORT=3000
BETTER_AUTH_URL=http://127.0.0.1:3000
BETTER_AUTH_SECRET=REPLACE_WITH_YOUR_GENERATED_SECRET
DATABASE_URL=file:./studio.db
STORAGE_DRIVER=local
OPENAI_API_KEY=
WHISPER_CLI_PATH=
WHISPER_MODEL_PATH=
RABBITMQ_URL=
REDIS_URL=
FFMPEG_PATH=ffmpeg
FFPROBE_PATH=ffprobe
```

- **Test without internet.** The automated tests below generate their own sample videos and work without Google sign-in or OpenAI. For a browser test with uploads, sign in with Google while online first. Once offline, an existing session can work until it expires. New Google sign-in needs internet.
- **Generate captions offline.** Before disconnecting, download the whisper.cpp executable and a compatible multilingual model. In `.env`, set `WHISPER_CLI_PATH="C:/path/to/whisper-cli.exe"` and `WHISPER_MODEL_PATH="C:/path/to/ggml-small-q5_1.bin"`. Leave `OPENAI_API_KEY` blank. The offline route can transcribe speech locally. Cloud translation and AI reference templates need internet and an OpenAI key.
- **Test OpenAI on localhost.** Fill `OPENAI_API_KEY`. The app and storage still run locally. Transcription and translation requests go to OpenAI.

If port 3000 is occupied, use `PORT=3001`, `BETTER_AUTH_URL=http://127.0.0.1:3001`, and the matching Google redirect URI. Use that same host and port for every sign-in attempt.

### 3. Create the SQLite database and start the app

```powershell
npm.cmd run db:setup
npm.cmd run dev
```

Open [the local editor](http://127.0.0.1:3000/studio). Upload a short clip. Add captions manually, import an SRT, or use offline Whisper if configured. Apply a timed video effect and a caption animation. Choose **Export → 1080p → Full style** and watch the downloaded MP4 across the effect's start and end. For a behind-person test, choose a well-lit clip with one visible speaker and confirm that the text passes behind the speaker in the output.

### 4. Run the automated export tests

Use a second PowerShell terminal in the same repo. These checks use generated media. The effects test uses a separate SQLite test database. Keep npm dependencies and Chrome installed and run the renderer bundle build before disconnecting.

```powershell
npm.cmd run check
New-Item -ItemType Directory -Force .studio | Out-Null
node template/render.mjs --build-bundle .studio/offline-test-bundle
$env:RENDER_CAPTION_BUNDLE = (Resolve-Path .studio/offline-test-bundle).Path
$env:OPENAI_API_KEY = ' '
$env:STORAGE_DRIVER = 'local'
$env:NODE_ENV = 'development'
node tests/audio-mix.mjs
node tests/word-animation.mjs
node tests/export-effects.mjs
```

The tests check mixed and muted audio, timed letter animation, and video effects and layouts in exported MP4 frames. If a test reports missing bundled fonts on Windows, turn generated font links into regular files and rerun the affected test:

```powershell
$public = (Resolve-Path .studio/offline-test-bundle/public).Path
$fonts = (Resolve-Path fonts).Path
Get-ChildItem -LiteralPath $public -File |
  Where-Object LinkType -eq 'SymbolicLink' |
  ForEach-Object {
    $source = Join-Path $fonts $_.Name
    [IO.File]::Delete($_.FullName)
    [IO.File]::Copy($source, $_.FullName)
  }
```

## Part B — Deploy on Hetzner with Docker and Supabase

This uses an Ubuntu 24.04 VPS, Caddy for HTTPS, Supabase PostgreSQL for accounts and project records, Cloudflare R2 for media, and Docker Compose workers for captions and exports. Start with a staging domain and Razorpay test keys if you want to validate payments before launch.

### 1. Point the domain to the VPS

Create a DNS **A** record for the real app domain, for example `captions.example.com`, pointing to the Hetzner server's public IPv4 address. Allow SSH and TCP ports **80** and **443** in your Hetzner firewall. Leave the app on the host's loopback port 3000. From your laptop, connect to the VPS using its SSH user and IP:

```powershell
ssh root@YOUR_SERVER_IP
```

### 2. Install Docker and Caddy on Ubuntu

Run this in the VPS terminal:

```bash
sudo apt update
sudo apt install -y ca-certificates curl git caddy
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker compose version
```

[Docker Engine for Ubuntu](https://docs.docker.com/engine/install/ubuntu/) · [Caddy installation](https://caddyserver.com/docs/install)

### 3. Get the app code and create the production configuration

```bash
git clone https://github.com/lovaraju431902/captainhub.git
cd captainhub
ls compose.yaml compose.supabase.yaml docs/env-setups/06-saas-docker-supabase.env.example
```

If the last two files are missing, extract the **CaptainHub environment setups ZIP** into the clone root on the VPS, or transfer `compose.supabase.yaml` and the `docs/env-setups` directory to their corresponding paths. The Supabase override keeps the bundled database inactive and points the migration task and both workers to the same Supabase database as the API.

```bash
umask 077
test -f .env || cp docs/env-setups/06-saas-docker-supabase.env.example .env
chmod 600 .env
openssl rand -hex 32
nano .env
```

Generate a separate random value for each of `BETTER_AUTH_SECRET`, `POSTGRES_PASSWORD`, `RABBITMQ_PASSWORD`, and `REDIS_PASSWORD`. Keep these stable between deployments. The base Compose file still requires the Postgres password for validation. Supabase provides its own database password.

Fill the rest of the file using the [environment setup guide](env-setups/README.md).

- Set `NODE_ENV=production`, `BETTER_AUTH_URL=https://captions.example.com` with your real domain, `PUBLIC_PORT=3000`, and `TRUST_PROXY=1` when Caddy is the only trusted reverse proxy.
- In Supabase SQL Editor, create the app schema with `CREATE SCHEMA IF NOT EXISTS captainhub;`. Keep it out of the Data API's exposed schemas. In **Connect**, copy the **Session pooler** URL on port **5432** to `DATABASE_URL`. Add `sslmode=require` and `schema=captainhub` as query parameters. Use a role that can create and alter tables in that schema. URL-encode special characters in the password. [Supabase Prisma setup](https://supabase.com/docs/guides/database/prisma)
- Set `STORAGE_DRIVER=r2` and fill `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`. Use a private R2 bucket and a bucket-scoped read/write key. [Cloudflare R2 credentials](https://developers.cloudflare.com/r2/api/tokens/)
- Fill `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ADMIN_EMAIL`. In Google Cloud add `https://captions.example.com/api/auth/callback/google` with your real domain. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server)
- Fill `OPENAI_API_KEY` for cloud captioning and translation. For Razorpay testing, use test keys and register `payment.captured` at `https://captions.example.com/api/billing/webhook` once HTTPS is live. Put the same webhook secret in `RAZORPAY_WEBHOOK_SECRET`. [Razorpay webhook setup](https://razorpay.com/docs/payments/dashboard/account-settings/webhooks)

Save with **Ctrl+O**, Enter, then **Ctrl+X**. Compose installs the app dependencies inside the image. Run the PostgreSQL migration through Compose.

### 4. Build, migrate, and start all services

```bash
sudo docker compose -f compose.yaml -f compose.supabase.yaml config --quiet
sudo docker compose -f compose.yaml -f compose.supabase.yaml build api
sudo docker compose -f compose.yaml -f compose.supabase.yaml up -d
sudo docker compose -f compose.yaml -f compose.supabase.yaml ps -a
sudo docker compose -f compose.yaml -f compose.supabase.yaml logs --tail=80 migrate api captions render
curl -fsS http://127.0.0.1:3000/api/config
```

`migrate` should finish with exit code 0. `api`, `captions`, `render`, `rabbitmq`, and `redis` should run. `/api/config` should report `google: true` when Google credentials are loaded and `captions: "cloud"` when OpenAI is configured. A separate database migration is needed to move any existing SQLite users and projects to Supabase.

### 5. Turn on public HTTPS

```bash
sudo nano /etc/caddy/Caddyfile
```

Add this site block and replace the example hostname. On a VPS already hosting other sites, keep their site blocks.

```caddyfile
captions.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
curl -fsS https://captions.example.com/api/config
```

Open the live domain in Chrome. Caddy obtains and renews certificates when DNS and ports 80 and 443 point to the VPS. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

### 6. Test the live deployment

1. Sign in with Google and upload a short sample. Reload the saved project and verify that the video plays.
2. Generate captions, then regenerate or translate them. Confirm the job finishes and the timing follows speech.
3. Add a caption animation, video effect, and a timed overlay. Adjust the audio mixer. Export **1080p → Full style** and play the downloaded MP4. Verify caption timing, active effects, overlay positions, and audio. Use a separate well-lit speaker clip for a behind-person check.
4. Check the private R2 bucket for the uploaded video and completed export. Look in **Your exports** for the download. In **Admin → Queue**, confirm that an active render appears and leaves the queue when done.
5. For billing, use a regular Google account with Razorpay **Test Mode** enabled. Complete a test checkout, wait for capture, and confirm the wallet increases once. Verify the test webhook in Razorpay before replacing test keys with live keys.

For a failed job, run:

```bash
sudo docker compose -f compose.yaml -f compose.supabase.yaml logs --tail=120 api captions render
sudo journalctl -u caddy -n 80 --no-pager
```

### 7. Update an existing production deployment

From the VPS clone root, run the following after active jobs finish. Keep the existing `.env`.

```bash
git pull --ff-only
sudo docker compose -f compose.yaml -f compose.supabase.yaml config --quiet
sudo docker compose -f compose.yaml -f compose.supabase.yaml build api
sudo docker compose -f compose.yaml -f compose.supabase.yaml up -d
sudo docker compose -f compose.yaml -f compose.supabase.yaml ps -a
sudo docker compose -f compose.yaml -f compose.supabase.yaml logs --tail=80 migrate api captions render
```
