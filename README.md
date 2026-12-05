# CaptainHub

CaptainHub is a browser-based subtitle editor for creators making short videos and reels. In the Caption Studio workspace, you can upload a video, transcribe speech, translate it into a separate subtitle track, style and position captions in the frame, and export an SRT file or an MP4 with burned-in captions at up to 2K. Better Auth handles accounts, Prisma and SQLite store projects and jobs, and the server can store media locally or in Cloudflare R2.

## Run locally

See [billing and launch economics](BILLING.md) for Google OAuth, Razorpay setup, credit rates, and pricing assumptions.

Install Node.js 22.12 or newer, Python 3, and FFmpeg with ffprobe, libx264, libass, and the libvpx decoder. Put `python`, `ffmpeg`, and `ffprobe` on your `PATH`, or set their executable paths in `.env`. Animated exports use Chrome or Chromium. On Linux, install fontconfig and fonts that cover the writing systems you plan to export.

Clone the repository and install dependencies.

```sh
git clone https://github.com/lovaraju431902/captainhub.git
cd captainhub
npm ci
```

Copy `.env.example` to `.env` with `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in Bash. Run the following command and paste its output into `BETTER_AUTH_SECRET` in `.env`. Keep the same secret between restarts so existing sessions remain valid.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Create the database, build the editor, and start the server.

```sh
npm run db:setup
npm run build
npm start
```

Open [Caption Studio](http://127.0.0.1:3000). Run `npm run check` to validate the Prisma schema and rebuild the frontend.

Try the portrait sample without an account. Its edits stay in the browser. Create an account to upload a video and save projects. Saved project links follow `/username/project/project-id` and open for the project owner after sign-in. Caption editing, SRT import and export, and MP4 rendering work without an AI key.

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
- Behind-object templates use the same foreground mask in preview and MP4 export. Lyric styles animate against caption timing. MP4s skip separate video effects and caption sounds.

## Service configuration

- Better Auth provides email/password accounts and session cookies. Prisma stores projects, subtitle tracks and jobs in SQLite. Run one application process with a persistent database volume. Set `DATABASE_URL` to its writable SQLite file and run `npm run db:setup` before starting a new release.
- Set `OPENAI_API_KEY` for transcription and translation. When a user starts an AI action, the server sends extracted audio or the selected track text to OpenAI. Media files use the configured storage driver. [OpenAI speech-to-text documentation](https://developers.openai.com/api/docs/guides/speech-to-text)
- Without an OpenAI key, set `WHISPER_CLI_PATH` to a whisper.cpp CLI executable and `WHISPER_MODEL_PATH` to its multilingual GGML model. The server can then generate same-language captions locally and add romanized tracks such as Telugu to Tenglish. Translation between languages uses OpenAI.
- Cloud generation uses `OPENAI_TRANSCRIPTION_MODEL` (default `gpt-transcribe`) for the words and Whisper for timing. Both upload and regeneration support Latin-script captions for the 22 regional language choices. Regional-English jobs surface cloud errors when a key is configured, so a failed request does not replace an existing track with lower-accuracy offline text.
- For offline captions, configure multilingual Whisper. For an optional Telugu-specific model, set `TELUGU_MODEL_PATH` and `TELUGU_TOKENS_PATH` with a compatible IndicConformer CTC model and token list. The Python environment needs `sherpa-onnx` and `numpy`. Offline Roman spelling is approximate and supports a subset of the regional options.
- Behind-person templates use the bundled PP-HumanSeg ONNX model. Install `numpy` and `onnxruntime` in the configured Python environment. The worker stores a person mask privately alongside the uploaded video. [OpenCV model source](https://huggingface.co/opencv/human_segmentation_pphumanseg)
- Local mode stores videos, masks, and exports in `.studio/objects`. To switch new uploads and exports to Cloudflare, set `STORAGE_DRIVER=r2` and configure `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` in `.env`. The S3 environment variables documented in `.env.example` also work. Use a private bucket with public access disabled. The server checks project ownership before streaming media and can still read earlier local files. [Cloudflare R2 JavaScript SDK documentation](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/)
- Set `R2_SSEC_KEY` to a persistent random 32-byte key encoded as 64 hexadecimal characters to enable R2 customer-key encryption for new media. Generate it with the same command used for `BETTER_AUTH_SECRET`, using a separate value. Keep a secure backup of the key and preserve it across deployments. R2 cannot recover the encrypted media if the key is lost. [Cloudflare R2 SSE-C documentation](https://developers.cloudflare.com/r2/examples/ssec/)
- For production, set `NODE_ENV=production`, configure your HTTPS origin in `BETTER_AUTH_URL`, and set a persistent secret. Use a reverse proxy with an upload limit above 150 MB and upload timeouts compatible with media normalization. Set `TRUST_PROXY=1` only when the application receives requests through exactly one trusted proxy.
- Jobs are processed in the application process. Queued jobs survive a restart. An interrupted running job can be started again. Provision temporary disk space for upload conversion and export.
- Animated MP4 exports require a Chromium browser and an FFmpeg build with the libvpx decoder. On Windows the renderer looks for an installed Chrome. You can set `REMOTION_BROWSER_EXECUTABLE` to an installed Chromium executable, or Remotion can provision its own browser. Review the [Remotion license terms](https://www.remotion.dev/docs/license) for your deployment.

## Distributed caption and export workers

CaptainHub can run the API and workers independently. PostgreSQL records each job before publication and stores its status, attempt count, and renewable lease. RabbitMQ delivers persistent messages to separate `captainhub.render` and `captainhub.captions` quorum queues. Redis coordinates publishers so multiple API replicas avoid publishing the same job concurrently. The API reconciles missing deliveries from PostgreSQL. Interrupted jobs can be reclaimed after the 90-second lease expires, up to three attempts, and only the current lease holder can publish a result. The web editor keeps using its existing job status and download endpoints.

### Run the stack with Docker Compose

1. Copy `.env.example` to `.env` if you do not have one. Set a shared `BETTER_AUTH_SECRET` of 32 characters or more. Set different URL-safe random values for `POSTGRES_PASSWORD`, `RABBITMQ_PASSWORD`, and `REDIS_PASSWORD`. Compose supplies the internal database and queue URLs. If another CaptainHub instance uses port 3000, set `PUBLIC_PORT=3001` and `BETTER_AUTH_URL=http://127.0.0.1:3001`.
2. Run `docker compose build api`, then `docker compose up -d`. The migration service initializes a separate PostgreSQL database. Existing SQLite users and projects stay in the original database. They require a separate data migration before using PostgreSQL.
3. Use `docker compose logs -f render captions` to check workers. Use `docker compose up -d --scale render=2` to run a second CPU render worker when the host has enough memory and CPU.

For a Linux host with a supported NVIDIA GPU, NVIDIA drivers, and NVIDIA Container Toolkit, start the same stack with `docker compose -f compose.yaml -f compose.gpu.yaml up -d` after building the image. The GPU override requires FFmpeg with NVIDIA H.264 encoding.

### Deploy across hosts

1. Build the Docker image and run `npm run db:deploy:postgres` once against the target database. Use the same image for the API and both worker roles.
2. Supply the same PostgreSQL `DATABASE_URL`, `RABBITMQ_URL`, `REDIS_URL`, and `QUEUE_PREFIX` to the services. Use private networking and authenticated TLS endpoints when supported. Set `NODE_ENV=production`, the public HTTPS `BETTER_AUTH_URL`, and a shared auth secret. Set `STORAGE_DRIVER=r2` and the same private bucket configuration on every instance. Any media stored on disk by an older SQLite installation needs to be copied before workers on other hosts can use it.
3. Run `npm start` for the API. Run `npm run worker` with `WORKER_ROLE=captions` on a CPU worker and with `WORKER_ROLE=render` on a render worker. Use `WORKER_CONCURRENCY=1` as the starting point for each render worker and scale worker replicas based on queue age. Mount the configured foreground model on render workers if customers use behind-object styles. Transcription credentials or local models belong on caption workers, and the API also needs their availability configuration to offer generation.

### Run the render worker on Hetzner

Start latency testing on a [Hetzner CCX43](https://www.hetzner.com/cloud/general-purpose/) where available. It has 16 dedicated x86 vCPUs, 64 GB RAM, and 360 GB NVMe. Use Ubuntu 24.04 with [Docker Engine and Compose](https://docs.docker.com/engine/install/ubuntu/). For a single server, use the regular Compose stack above.

For a separate render server, use the same checkout as the API and connect it to the existing PostgreSQL, RabbitMQ and Redis endpoints over a private network. The worker publishes no ports. Set the same `DATABASE_URL`, `RABBITMQ_URL`, `REDIS_URL`, `QUEUE_PREFIX`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, and private R2 settings in `.env.render`. Use service addresses reachable from this host. Names such as `postgres` from the default Compose stack resolve only within that stack. Run database migrations from the API deployment.

Add these starting settings to `.env.render` on the worker:

```dotenv
WORKER_CONCURRENCY=1
RENDER_ENCODER=cpu
RENDER_FRAME_CONCURRENCY=6
RENDER_EFFECT_CONCURRENCY=4
RENDER_FILTER_THREADS=4
RENDER_CPU_THREADS=6
RENDER_OVERLAY_FPS=15
```

```bash
chmod 600 .env.render
docker compose -f compose.render.yaml up -d --build
docker compose -f compose.render.yaml logs -f render
```

Verify a new export reaches the Hetzner worker before stopping an older worker. Keep Cloudflare R2 for source videos, foreground masks, and completed MP4s. Measure queue wait and the effects, captions, and encoding stages separately against representative clips before scaling.

### Tune export speed

- Both export modes render timed video effects and layouts. **Fast subtitles** uses FFmpeg for static captions with timing, position, and colors. Both modes include timeline sounds and the end thumbnail. **Full style** also renders animated templates, backgrounds, and overlays. Its transparent caption layer defaults to 15 FPS. Set `RENDER_OVERLAY_FPS=30` for smoother caption motion. The source video cadence is handled separately.
- For latency testing, use a dedicated x86 render worker and fast local scratch storage. A starting profile for 16 vCPUs and 32 GiB RAM is `WORKER_CONCURRENCY=1`, `RENDER_FRAME_CONCURRENCY=6`, `RENDER_CPU_THREADS=6`, `RENDER_FILTER_THREADS=4`, and `RENDER_OVERLAY_FPS=15`. Keep the API and caption workers separate from the renderer. Measure caption-layer time, final encode time, and queue wait separately before increasing concurrency.
- An NVIDIA worker with NVENC speeds up the final H.264 encode. Compare caption-layer and encoding times before changing hardware. Test 38-second, 2-minute, and 15-minute clips at the actual resolutions and styles you sell, including behind-person templates. Use their measured completion times for customer estimates.

- `RENDER_ENCODER=nvenc` requires NVIDIA hardware encoding. `auto` probes H.264 at the export dimensions and falls back to CPU if unavailable. `cpu` uses libx264.
- Increase `RENDER_FRAME_CONCURRENCY` to render more caption frames at once. Start with three on a dedicated worker and measure memory use. `RENDER_EFFECT_CONCURRENCY`, `RENDER_FILTER_THREADS`, and `RENDER_CPU_THREADS` tune the video-effects pass, FFmpeg filters, and software encoder respectively.
- Use fast local scratch storage for intermediate files. Render worker logs report caption-layer and final-encode timings separately. Benchmark the same reel before scaling or switching encoders.
- Container builds precompile the caption renderer and fonts so workers can reuse the same bundle across exports. For a deployment without containers, build a fresh bundle from the same checkout with `node template/render.mjs --build-bundle .studio/caption-bundle` and set `RENDER_CAPTION_BUNDLE=.studio/caption-bundle`. Builds for video effects still use a private directory for the current project's media.

## Source attribution

Caption Studio reuses Subtle's caption grouping, emphasis logic, fonts, and animated styles from the source archive. The original code and third-party assets retain their existing notices. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md).
