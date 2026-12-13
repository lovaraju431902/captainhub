# CaptainHub Asset Library

The public hub is a separate Next.js application in the CaptainHub repository. It runs on port 3011 and uses Node.js 22.12 or newer. SQLite stores the searchable catalog. The gallery and read APIs are public. Public access covers the gallery and read APIs. A management key authorizes catalog changes.

From the repository root:

```sh
cd asset-hub
npm ci
npm run build
npm start
```

The starter catalog loads automatically. Assets have a stable ID formed from their category and English slug, such as `png/hen`. Display names, Tenglish aliases, Telugu script, mood, folder, and tags can change without breaking prompts that refer to that ID.

## Upload from the website

Set a strong private `ASSET_HUB_WRITE_KEY` in the hub server environment, then restart the hub. Open **Upload asset** to upload a PNG, image, clip, music track, sound, font, or background. Add the English display name, optional Telugu or Tenglish name, comma-separated search aliases, tags, and emotions. Enter the management key and select **Upload file**. New folders can be named directly in the upload form or created separately under **New folder**. **New category** creates a category with its own editor media type. Browsers can view the assets without signing in.

Website uploads are saved under `ASSET_HUB_UPLOAD_DIR`, defaulting to the `uploads` directory alongside the SQLite database. Mount both on durable storage. Files are limited to 100 MB and fonts to 1 MB. Built-in transition, template, layout, and effect entries refer to existing editor presets. Use the manifest workflow below to publish files that already live on Cloudinary.

## Add Cloudinary assets

Upload approved public files to a Cloudinary folder, for example `captainhub/png/animals/farm/hen-kodi`. Set `CLOUDINARY_CLOUD_NAME` in the hub environment. The hub uses public Cloudinary delivery, so its media routes do not need an API secret.

Create a manifest for the files you want to list:

```json
[
  {
    "category": "png",
    "slug": "village-hen",
    "name": "Village Hen",
    "teluguish": "Ooru Kodi",
    "folder": "Animals / Farm",
    "aliases": ["kodi", "కోడి", "chicken"],
    "tags": ["animal", "bird", "farm", "explainer"],
    "emotions": ["playful", "curious"],
    "format": "PNG",
    "cloudinaryId": "captainhub/png/animals/farm/hen-kodi"
  }
]
```

```sh
node scripts/import.mjs /path/to/manifest.json
```

Keep `ASSET_HUB_DATABASE` on a persistent volume in production. Its default location is `.data/catalog.sqlite`. Set `CAPTAINHUB_MEDIA_ORIGIN` to the existing editor origin if you want built-in images and clips to load through the editor's CDN. The hub can also serve the built-ins from the repository. If it runs from a different working directory, set `CAPTAINHUB_MEDIA_ROOT` to the repository root.

Set `ASSET_HUB_URL` in the main editor server environment to the hub's origin. Use a service name or another reachable origin when the editor runs in Docker. The editor uses the hub's search API and imports approved assets into the current project. For contextual full-reel planning, set the editor's existing `OPENAI_API_KEY`. The editor sends a small set of video frames and timestamped caption excerpts for that planning request.

## API

| Request | Response |
| --- | --- |
| `GET /api/assets?q=kodi&category=png&limit=30&offset=0` | Ranked, paginated results. Optional filters include `folder` and `emotion`. |
| `POST /api/manage` | Multipart upload, category, or folder creation with the management key. |
| `GET /api/assets?folders=1` | Categories and folder counts. |
| `GET /api/assets?id=png%2Fhen` | One item by stable ID. |
| `GET /api/media?id=png%2Fhen` | Source media or redirect. Add `preview=1` for supported thumbnails. |
