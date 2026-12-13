# CaptainHub AI providers

## Set up

Install the locked dependencies in the editor repository with `npm ci`. Set the following values in the server's existing `.env`, then restart the API and caption worker. Keep secrets on the server.

| Setting | Value or purpose |
| --- | --- |
| `AI_TRANSCRIPTION_PROVIDER` | `groq` in the example setup. `openai` selects OpenAI for speech. `local` selects the already configured local recognizer. |
| `GROQ_API_KEY` | A server key from [GroqCloud API Keys](https://console.groq.com/keys). |
| `GROQ_TRANSCRIPTION_MODEL` | Defaults to `whisper-large-v3-turbo`. |
| `OPENAI_API_KEY` | A project key from [OpenAI API Keys](https://platform.openai.com/api-keys). Used for translation, transliteration, reference images, and prompt planning. |
| `OPENAI_TRANSCRIPTION_MODEL` | Defaults to `gpt-transcribe`, the model used when OpenAI speech is selected. |
| `OPENAI_TRANSLATION_MODEL` and `OPENAI_REFERENCE_MODEL` | Both default to `gpt-6-luna`. Existing environment overrides still apply. |
| `AI_ENABLE_FALLBACK` | Defaults to `false`. Setting it to `true` allows an OpenAI speech request after a temporary Groq failure when the OpenAI key is configured. |
| `AI_ENABLE_CACHE` | Defaults to `true`. Uses private tenant-scoped keys and existing Redis when available. |
| `AI_MAX_RETRIES` and `AI_REQUEST_TIMEOUT_MS` | Default to three rate-limit/service-unavailable retries and a 120-second timeout per attempt. |

When upgrading a checkout without `AI_TRANSCRIPTION_PROVIDER`, the server picks a configured Groq key first, then OpenAI, then local speech. Explicitly selecting a provider requires its corresponding credentials. `AI_TRANSLATION_PROVIDER` and `AI_REFERENCE_PROVIDER` accept `openai`. The project database needs no new migration. Existing caption jobs store speech snapshots and usage in their private result data. Reference image usage is available in structured server logs.

## Verify locally

Run these from the editor repository:

```sh
node --test tests/ai-providers.test.mjs
npm run check
```

Run these from `asset-hub`:

```sh
node --test tests/catalog.test.mjs
npm run build
```

The tests mock provider responses. To review a real video after you configure keys, start the app and generate same-language captions on an existing short Telugu-English project. Play through the caption transitions, then use Translate for Tenglish or another language. In **Track tools → Regroup captions**, build a new track from existing word timings. Both SRT and VTT are available under Export.

## File changes

New AI and timeline code lives in `server/ai.mjs`, `shared/caption-grouping.mjs`, `shared/chroma-key.mjs`, and `web/chroma-key.mjs`. The pure word alignment helper moved from `server/caption-alignment.mjs` to `shared/caption-alignment.mjs` so the editor can reuse it. AI tests live in `tests/ai-providers.test.mjs`.

Updated server files are `server/index.mjs`, `server/jobs.mjs`, `server/media.mjs`, `server/read-cache.mjs`, and `server/asset-hub.mjs`. Editor and renderer changes are in `studio.html`, `web/main.mjs`, `web/timeline-media.mjs`, `web/video-effects.mjs`, `web/workspace.css`, `shared/captions.mjs`, `shared/prompt-edits.mjs`, `shared/video-effects.mjs`, and `template/src/VideoEffects.tsx`. The official `groq-sdk` and `openai` packages are in the root package manifest and lockfile.

Asset Hub changed `app/globals.css`, `app/api/media/route.js`, `components/asset-library.js`, `lib/catalog.mjs`, and its Next.js configuration. It added `app/api/manage/route.js`, `components/asset-manager.js`, `lib/uploads.mjs`, and `tests/catalog.test.mjs`.

## Usage and pricing

Groq Whisper Large v3 Turbo is listed at $0.04 per hour of audio, about $0.00067 per minute, with a minimum billed duration of 10 seconds per request. Translation and reference images on GPT-6 Luna depend on the input and output token counts. Standard listed rates are $0.10 and $0.50 per million input and output tokens, respectively. These estimates cover provider processing. CaptainHub subscription credit rates are configured separately. [Groq model card](https://console.groq.com/docs/model/whisper-large-v3-turbo) · [OpenAI model card](https://developers.openai.com/api/docs/models/gpt-6-luna)

Groq supplies original word timestamps. Translated word highlights use approximate alignment within the original caption interval. The image analyzer estimates typography from visible design. Long audio is first compressed locally and split into overlapping windows near pauses when the encoded file exceeds the attachment limit.

Logs identify operations, outcomes, models, retry counts, timings, cache hits, and available usage. Set `AI_GROQ_USD_PER_HOUR` and, if needed, `AI_OPENAI_TRANSCRIPTION_USD_PER_MINUTE` to tune the estimates.
