# Third-party software, models and fonts

See `LICENSE` for the copyright and permission notice covering the caption engine. The components and assets listed below have their own terms.

## Bundled in this repository

| Item | Licence | Where |
|---|---|---|
| Inter (Regular, Medium, SemiBold, Bold) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Inter.txt` |
| Poppins (Medium, SemiBold, SemiBold Italic, Bold, ExtraBold, Black) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Poppins.txt` |
| Montserrat (Medium, Bold, ExtraBold, Black) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Montserrat.txt` |
| Pinyon Script | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-PinyonScript.txt` |
| Instrument Serif (Regular, Italic) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-InstrumentSerif.txt` |
| Playfair Display (Medium Italic, Black Italic) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-PlayfairDisplay.txt` |
| Caveat (SemiBold) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Caveat.txt` |
| Courier Prime (Regular, Bold) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-CourierPrime.txt` |
| Anton | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Anton.txt` |
| Bebas Neue | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-BebasNeue.txt` |
| Archivo Black | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-ArchivoBlack.txt` |
| Abril Fatface | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-AbrilFatface.txt` |
| Libre Baskerville (variable weight) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-LibreBaskerville.txt` |
| Corben (Bold) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-Corben.txt` |
| Gloria Hallelujah | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-GloriaHallelujah.txt` |
| Reenie Beanie | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-ReenieBeanie.txt` |
| Noto Sans Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam (variable weight) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-NotoSans*.txt` |
| Noto Nastaliq Urdu (variable weight) | SIL Open Font License 1.1 | `fonts/`, `fonts/OFL-NotoNastaliqUrdu.txt` |

The Montserrat and Inter files are static weights cut from the upstream variable fonts with fontTools
(`fonttools varLib.instancer`), with the family name set to match the weight. The Noto Sans files keep their weight
axis; their width axis is pinned to 100 with the same tool, which makes them about a third smaller. All other font files are unmodified
copies from https://github.com/google/fonts.

## Installed or called at run time (not bundled)

| Item | Licence | How it is used |
|---|---|---|
| Remotion (`remotion`, `@remotion/*`) | Remotion License: free for individuals and for companies of up to 3 people; larger companies need a Company License. Text: https://github.com/remotion-dev/remotion/blob/main/LICENSE.md, terms: https://www.remotion.dev/docs/license | `npm ci` in `template/` on first render. Renders the caption layer. **If your company has more than 3 people, check the Remotion licence before deploying the renderer.** |
| React, React DOM | MIT | installed with Remotion |
| mlx-whisper (ml-explore/mlx-examples) | MIT | transcription, run through `uv` or `pip install mlx-whisper` |
| Whisper large-v3-turbo weights (`mlx-community/whisper-large-v3-turbo`) | MIT (OpenAI Whisper) | downloaded from Hugging Face on first transcription (about 1.6 GB) |
| ffmpeg / ffprobe | LGPL or GPL depending on the build | must already be installed; used for audio extraction, compositing and frame grabs |
| Apple Vision framework | part of macOS | person segmentation for behind mode (`scripts/vision-matte`) and face/hand detection for placement (`scripts/vision-subject`) |
| NumPy (BSD-3-Clause), Pillow (MIT-CMU) | as stated | `scripts/verify.py` (both) and `scripts/beats.py` (NumPy) |
| Sarvam AI speech-to-text (`saaras:v4`), optional | Sarvam's API terms, your own key | only with `--engine sarvam` and `SARVAM_API_KEY`: the audio is sent to Sarvam to write the words of an Indian language. Off by default. |

## Optional, never bundled and never called by default

| Item | Licence | Note |
|---|---|---|
| WhisperX | BSD-2-Clause | forced alignment for tighter word edges. Not wired in yet; if you run it yourself, write its word times into `words.json` (format in `docs/ARCHITECTURE.md`) and pass `--words`. |
| RobustVideoMatting | GPL-3.0 | an alternative matte for difficult hair. CaptainHub does not include or link it. If you install and run it yourself, pass its alpha video in place of `matte.mp4` (white = person). Mind the GPL if you redistribute it. |

Not used on purpose: BRIA RMBG 1.4 / 2.0 (non-commercial licence).
