# CaptainHub

CaptainHub is a browser-based subtitle editor for creators making short videos and reels. In the Caption Studio workspace, you can upload a video, transcribe speech, translate it into a separate subtitle track, style and position captions in the frame, and export an SRT file or an MP4 with burned-in captions at up to 2K. Better Auth handles accounts, Prisma and Supabase PostgreSQL store projects and jobs, and Cloudflare R2 stores video files.

## Run CaptainHub with Docker

Use the same stack on your Windows laptop and on Hetzner. Docker runs the API,
the caption and render workers, RabbitMQ, and Redis. Supabase holds the
database. Cloudflare R2 holds videos and exports. OpenAI handles caption
generation and translation, and Razorpay handles credit purchases. See the [AI provider setup](docs/AI-PROVIDERS.md) for Groq speech, OpenAI text and vision, and local operation.

### 1. Configure the services

Run all commands from the folder containing `compose.yaml`. On Windows, use
**Git Bash** in VS Code or Antigravity and keep Docker Desktop running. On
Hetzner, use an Ubuntu server with [Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/ubuntu/).

```bash
docker compose version
[ -f .env ] || cp .env.example .env
```

Open `.env` and fill the values below. Keep existing credentials when updating
an existing installation. Use the Supabase URL under `DATABASE_URL`, including
when an existing file calls it `DIRECT_URL`.

| Setting | Value or source |
| --- | --- |
| `BETTER_AUTH_SECRET`, `RABBITMQ_PASSWORD`, `REDIS_PASSWORD` | Generate a different random hex value for each. Run `openssl rand -hex 32` three times and save the values in `.env`. |
| `DATABASE_URL` | Supabase **Connect → Session pooler**, port **5432**. Replace the password placeholder and URL-encode special characters. For a fresh environment, create a schema with `CREATE SCHEMA IF NOT EXISTS captainhub;` in Supabase SQL Editor, then append `?sslmode=require&schema=captainhub` to the URL, or use `&` if it already has a query string. Keep the schema out of Supabase Data API exposed schemas. Preserve the correct schema in an existing deployment. [Supabase Prisma setup](https://supabase.com/docs/guides/database/prisma) |
| `STORAGE_DRIVER`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Set the driver to `r2`. Create a private Cloudflare R2 bucket and a bucket-scoped **Object Read & Write** token. [R2 credential guide](https://developers.cloudflare.com/r2/api/tokens/) |
| `OPENAI_API_KEY` | Use a key from an OpenAI API project with billing enabled. [OpenAI API keys](https://platform.openai.com/api-keys) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAIL` | Use the Google OAuth **Web application** client and the Google email that should have admin access. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Use Test Mode API keys locally. Set the webhook secret to a separate random value and configure that same value in Razorpay. [Razorpay setup](BILLING.md#configuration) |

For verified Supabase TLS, include `sslaccept=strict` and
`sslcert=/run/captainhub/supabase-ca.crt` in `DATABASE_URL`. The Supabase
Compose file mounts the bundled public CA into the API, migration, and workers.
[Supabase SSL configuration](https://supabase.com/docs/guides/platform/ssl-enforcement)

Use test credentials, a separate Supabase database or schema, and a separate R2
bucket for localhost if you want the test and production data isolated.

### 2. Start on Windows first

Use these settings in your localhost `.env`:

```dotenv
NODE_ENV=development
PUBLIC_PORT=3002
BETTER_AUTH_URL=http://127.0.0.1:3002
TRUST_PROXY=0
STORAGE_DRIVER=r2
```

Add `http://127.0.0.1:3002/api/auth/callback/google` to the OAuth client's
Authorized redirect URIs. The port in `PUBLIC_PORT`, `BETTER_AUTH_URL`, and
Google's redirect URI must match. If 3002 is busy, choose a free port and change
all three.

In Git Bash:

```bash
bash start.sh
bash logs.sh
```

The start script builds the image, starts RabbitMQ and Redis, applies the
Supabase migrations, and starts the API and both workers. Open
[CaptainHub on localhost](http://127.0.0.1:3002) once `migrate` shows
`Exited (0)` and the API is up. Docker installs npm dependencies, FFmpeg,
Chromium, and the Python runtime for effects inside the image.

Sign in, upload a short video, generate captions, add an effect, and export
using **Full style**. Verify the upload and export are in R2. Test Razorpay
checkout with a regular account because admins have unlimited credits. For
Razorpay to deliver webhooks to a local app, use a public HTTPS tunnel or
staging URL ending in `/api/billing/webhook`. The browser checkout test can
verify a captured payment without waiting for webhook delivery.
[Razorpay webhook testing](https://razorpay.com/docs/webhooks/validate-test)

### 3. Deploy the same stack on Hetzner

Point your domain to the VPS. Allow SSH and TCP ports 80 and 443 in the Hetzner
firewall. Clone the same release on the VPS and create its own `.env`.

```bash
git clone https://github.com/lovaraju431902/captainhub.git
cd captainhub
umask 077
[ -f .env ] || cp .env.example .env
chmod 600 .env
nano .env
```

Fill the service credentials for production. Set these values with your real
domain. This example assumes Caddy is the only trusted reverse proxy.

```dotenv
NODE_ENV=production
PUBLIC_PORT=3000
BETTER_AUTH_URL=https://captions.example.com
TRUST_PROXY=1
STORAGE_DRIVER=r2
```

Register `https://captions.example.com/api/auth/callback/google` with Google.
Start the stack:

```bash
bash start.sh
bash logs.sh
curl -fsS http://127.0.0.1:3000/api/config
```

Run these commands from a Linux account with Docker access. Exit the log
viewer with Ctrl+C to run the health check. Install [Caddy](https://caddyserver.com/docs/install)
and add the site block to `/etc/caddy/Caddyfile`, using your real domain:

```caddyfile
captions.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
caddy validate --config /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy
curl -fsS https://captions.example.com/api/config
```

Repeat the upload, caption, and Full style export checks at the live URL. In
Razorpay register the public HTTPS webhook `/api/billing/webhook` for
`payment.captured` and enable automatic capture. Verify a Test Mode purchase
adds the pack credits once. Then configure the Live Mode keys and webhook
secret and run `bash restart.sh`.

### Daily commands

| Command | What it does |
| --- | --- |
| `bash start.sh` | Build the current checkout, apply migrations, and start the stack. |
| `bash stop.sh` | Stop the containers and keep their data. |
| `bash logs.sh` | Follow app, migration and worker logs. Use `bash logs.sh render` for one service. |
| `bash restart.sh` | Recreate containers from the existing image with the current `.env`. |

For a code update, run `git pull --ff-only` and then `bash start.sh`. The scripts
use Supabase in both environments and keep the bundled PostgreSQL service inactive.

## Subtitle workflow

- Use **New reel** to drop in an MP4, MOV, M4V, WebM or MKV video up to 150 MB or 15 minutes. Choose the spoken and caption languages, then select **Upload & generate captions** to queue transcription with the upload. **Upload only** is available for manual editing. The server normalizes playback to MP4 and stores the normalized copy.
- Use **Generate captions** for AI speech-to-text, or add captions by hand or import an SRT through **Track tools**.
- Use **Translate** to create a timed track. Presets include Tenglish, Tamil-English (Tanglish), Hinglish, and native-script options. **Other language or style** accepts additional targets. Translation quality varies by language and model.
- Drag captions anywhere on the preview. The inspector also provides X/Y inputs, text and timing edits, find and replace, word highlights, individual word colors, font and size, and background and outline controls.
- Open **Templates** to browse styles for short-form hooks, regional scripts, karaoke, and behind-subject text. Choosing a template applies it across the project while preserving cue text, timing, and explicit placement. Set entrance and exit transitions on individual captions or apply them across the track.
- Zoom the timeline to inspect words, captions, and the source audio waveform. Word boundaries use transcription timing when available and are estimated for imported or manually entered text.
- Export the selected track as SRT or H.264 MP4 in 2K (1440p), 1080p, or 720p. The export preserves the source aspect ratio and original audio. It renders caption styling and text animation at the selected resolution. A Clean track with every transition disabled can use the static FFmpeg and libass path.
- In **Effects → Layouts**, add timed arrangements such as Film Grain, Motivation Box, and Cinema Window. Trim or move each layout in the timeline.
- **Sounds** includes 20 original effects for editor playback. Generated captions start with Auto enabled. Choose a sound, adjust its volume, or turn it off. Sync sounds to each caption, each spoken word, or highlighted words.
- Behind-object templates use the same foreground mask in preview and MP4 export. Lyric styles animate against caption timing. Full style MP4s preserve timed video effects and caption sounds.

### Tune export speed

- Both export modes render timed video effects and layouts. **Fast subtitles** uses FFmpeg for static captions with timing, position, and colors. Both modes include timeline sounds and the end thumbnail. **Full style** also renders animated templates, backgrounds, and overlays. The caption layer defaults to 15 FPS and rises to 24 FPS on the reduced-resolution profile or 30 FPS at full resolution when the track uses a word animation. Use `RENDER_OVERLAY_FPS=30` to set a higher minimum. The source video cadence is handled separately.
- Workers with two CPU cores or fewer cap browser-rendered layers at a 540 px short edge and composite them into the selected MP4 resolution. Set `RENDER_LAYER_SHORT_EDGE=0` to render layers at full resolution or specify a different cap in pixels. Browser worker counts are capped at available CPU cores.
- For latency testing, use a dedicated x86 render worker and fast local scratch storage. A starting profile for 16 vCPUs and 32 GiB RAM is `WORKER_CONCURRENCY=1`, `RENDER_FRAME_CONCURRENCY=6`, `RENDER_CPU_THREADS=6`, `RENDER_FILTER_THREADS=4`, and `RENDER_OVERLAY_FPS=15`. Keep the API and caption workers separate from the renderer. Measure caption-layer time, final encode time, and queue wait separately before increasing concurrency.
- An NVIDIA worker with NVENC speeds up the final H.264 encode. Compare caption-layer and encoding times before changing hardware. Test 38-second, 2-minute, and 15-minute clips at the actual resolutions and styles you sell, including behind-person templates. Use their measured completion times for customer estimates.

- `RENDER_ENCODER=nvenc` requires NVIDIA hardware encoding. `auto` probes H.264 at the export dimensions and falls back to CPU if unavailable. `cpu` uses libx264.
- Increase `RENDER_FRAME_CONCURRENCY` to render more caption frames at once. Start with three on a dedicated worker and measure memory use. `RENDER_EFFECT_CONCURRENCY`, `RENDER_FILTER_THREADS`, and `RENDER_CPU_THREADS` tune the video-effects pass, FFmpeg filters, and software encoder respectively.
- Use fast local scratch storage for intermediate files. Render worker logs report caption-layer and final-encode timings separately. Benchmark the same reel before scaling or switching encoders.
- Container builds precompile the caption renderer and fonts so workers can reuse the same bundle across exports. For a deployment without containers, build a fresh bundle from the same checkout with `node template/render.mjs --build-bundle .studio/caption-bundle` and set `RENDER_CAPTION_BUNDLE=.studio/caption-bundle`. Builds for video effects still use a private directory for the current project's media.

## Licenses

See [LICENSE](LICENSE) for the software license and [THIRD_PARTY.md](THIRD_PARTY.md) for component, model, and font notices.
