# CaptainHub

CaptainHub is a browser-based subtitle editor for creators making short videos and reels. In the Caption Studio workspace, you can upload a video, transcribe speech, translate it into a separate subtitle track, style and position captions in the frame, and export an SRT file or an 8K MP4 with burned-in captions. Better Auth handles accounts, Prisma and SQLite store projects and jobs, and the server can store media locally or in Cloudflare R2.

## Run locally

Install Node.js 22.12 or newer, Python 3, and FFmpeg with ffprobe, libx264, libx265, libass, and the libvpx decoder. Put `python`, `ffmpeg`, and `ffprobe` on your `PATH`, or set their executable paths in `.env`. Animated exports use Chrome or Chromium. On Linux, install fontconfig and fonts that cover the writing systems you plan to export.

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
- Export the selected track as SRT or as an 8K HEVC MP4 with captions burned in. Standard landscape and portrait exports are 7680 × 4320 and 4320 × 7680 respectively. Other aspect ratios fit within the same pixel budget. Animated presets use the same caption components in preview and export. The Clean style uses FFmpeg and libass, so its font fallback and wrapping can differ slightly from the browser preview.
- Behind-object templates use the same foreground mask in preview and MP4 export. Lyric styles animate against the caption timing. Lower-resolution video is upscaled for 8K export, so the source resolution still determines the amount of picture detail.

## Service configuration

- Better Auth provides email/password accounts and session cookies. Prisma stores projects, subtitle tracks and jobs in SQLite. Run one application process with a persistent database volume. Set `DATABASE_URL` to its writable SQLite file and run `npm run db:setup` before starting a new release.
- Set `OPENAI_API_KEY` for transcription and translation. When a user starts an AI action, the server sends extracted audio or the selected track text to OpenAI. Media files use the configured storage driver. [OpenAI speech-to-text documentation](https://developers.openai.com/api/docs/guides/speech-to-text)
- Without an OpenAI key, set `WHISPER_CLI_PATH` to a whisper.cpp CLI executable and `WHISPER_MODEL_PATH` to its multilingual GGML model. The server can then generate same-language captions locally and add romanized tracks such as Telugu to Tenglish. Translation between languages uses OpenAI.
- To use a Telugu-specific model for local captions, configure `TELUGU_MODEL_PATH` and `TELUGU_TOKENS_PATH` with a compatible IndicConformer CTC model and token list. The Python environment needs `sherpa-onnx` and `numpy`. If OpenAI returns a provider error, eligible jobs can use the local model.
- For behind-object templates, set `FOREGROUND_MODEL_PATH` to the U2NETP ONNX model. Install `numpy` and `onnxruntime` in the configured Python environment. The worker creates one mask per uploaded video and stores it privately alongside the media. [Model source and download](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py)
- Local mode stores videos, masks, and exports in `.studio/objects`. To switch new uploads and exports to Cloudflare, set `STORAGE_DRIVER=r2` and configure `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` in `.env`. The S3 environment variables documented in `.env.example` also work. Use a private bucket with public access disabled. The server checks project ownership before streaming media and can still read earlier local files. [Cloudflare R2 JavaScript SDK documentation](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/)
- For production, set `NODE_ENV=production`, configure your HTTPS origin in `BETTER_AUTH_URL`, and set a persistent secret. Use a reverse proxy with an upload limit above 150 MB and upload timeouts compatible with media normalization. Set `TRUST_PROXY=1` only when the application receives requests through exactly one trusted proxy.
- Jobs are processed in the application process. Queued jobs survive a restart. An interrupted running job can be started again. Provision temporary disk space for upload conversion and export.
- Animated MP4 exports require a Chromium browser and an FFmpeg build with the libvpx decoder. On Windows the renderer looks for an installed Chrome. You can set `REMOTION_BROWSER_EXECUTABLE` to an installed Chromium executable, or Remotion can provision its own browser. Review the [Remotion license terms](https://www.remotion.dev/docs/license) for your deployment.

## Source attribution

Caption Studio reuses Subtle's caption grouping, emphasis logic, fonts, and animated styles from the source archive. The original code and third-party assets retain their existing notices. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md).
