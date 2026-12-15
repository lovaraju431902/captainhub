#!/usr/bin/env node
// Renders ONLY the caption layer, transparent (ProRes 4444 + alpha). ffmpeg composites later.
// node template/render.mjs --captions captions.json --style style.json --layer all|behind|front|mask --out overlay.mov
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile, spawnSync} from 'node:child_process';
import {promisify} from 'node:util';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {usesFilmGrain} from '../shared/long-video-effects.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fontsDir = path.resolve(here, '..', 'fonts');

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    o[k] = v;
  }
  return o;
}
const args = parseArgs(process.argv.slice(2));
const die = (m) => {
  console.error(m);
  process.exit(1);
};
const buildBundle = args['build-bundle'];
if (!buildBundle && (!args.captions || !args.style || (!args.out && !args.png))) {
  die('usage: node render.mjs --captions <captions.json> --style <style.json> [--layer all|behind|front|mask] --out <overlay.mov>\n' +
      '       optional: --concurrency n  --frames a-b  --still <frame> --png <file>');
}
const layer = args.layer ?? 'all';
if (!['all', 'behind', 'front', 'mask'].includes(layer)) die('--layer must be all, behind, front or mask');
const rp = (p) => path.resolve(process.cwd(), p);
const captions = !buildBundle && JSON.parse(fs.readFileSync(rp(args.captions), 'utf8'));
const style = !buildBundle && JSON.parse(fs.readFileSync(rp(args.style), 'utf8'));
const videoEffects = args['source-video'] && JSON.parse(fs.readFileSync(rp(args['video-effects']), 'utf8'));
const fontSpecs = (o, out = []) => {
  if (o && typeof o === 'object') {
    if (typeof o.file === 'string' && typeof o.family === 'string') out.push(o);
    else for (const v of Object.values(o)) fontSpecs(v, out);
  }
  return out;
};
for (const f of fontSpecs(style)) {
  if (!f.data && !fs.existsSync(path.join(fontsDir, f.file))) die(`font not found: ${path.join(fontsDir, f.file)}`);
}

let hasRenderer = true;
try { import.meta.resolve('@remotion/renderer'); } catch { hasRenderer = false; }
if (!hasRenderer) {
  console.error('template/node_modules is missing, running npm ci (first run only)...');
  const r = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], {cwd: here, stdio: 'inherit', shell: process.platform === 'win32'});
  if (r.status !== 0) die('npm ci failed');
}

const {bundle} = await import('@remotion/bundler');
const bundleRenderer = async outDir => {
  const destination = await bundle({
    entryPoint: path.join(here, 'src', 'index.ts'),
    publicDir: fontsDir,
    outDir,
    enableCaching: false,
  });
  if (process.platform === 'win32') {
    // Remotion's static server skips links. Windows cloud folders may bundle fonts as links.
    const publicDir = path.join(destination,'public');
    for (const file of fs.readdirSync(publicDir,{withFileTypes:true,recursive:true})) {
      if (!file.isSymbolicLink()) continue;
      const target = path.join(file.parentPath,file.name);
      if (!fs.statSync(target).isFile()) continue;
      const source = path.join(fontsDir,path.relative(publicDir,target));
      fs.unlinkSync(target);
      fs.copyFileSync(source,target);
    }
  }
  return destination;
};
if (buildBundle) {
  await bundleRenderer(rp(buildBundle));
  console.log('Caption renderer bundle built.');
  process.exit(0);
}
const {openBrowser, renderMedia, renderStill, selectComposition} = await import('@remotion/renderer');
const installedChrome = process.platform === 'win32'
  ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)
      .map(dir => path.join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe')).find(file => fs.existsSync(file))
  : undefined;
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || installedChrome;
const options = browserExecutable ? {browserExecutable} : {};

const t0 = Date.now();
const mask = Boolean(args['mask-video']);
const outputFps = captions.video.fps;
const sourceFps = Math.min(outputFps, Math.max(1, Math.ceil(Number(args['source-fps']) || outputFps)));
const insert = args['insert-fit'] && {fit:args['insert-fit'],background:args['insert-background']};
const layoutFrames = {};
const inputProps = videoEffects ? {captions, clips:videoEffects, mask, sourceFps, layoutFrames, ranges:captions.effectRanges ?? [], ...(insert && {insert})} : {captions, style, layer, ranges:captions.captionRanges ?? []};
let lastUpdate = 0;
function report(progress) {
  if (!args.progress || (progress < 1 && Date.now() - lastUpdate < 750)) return;
  lastUpdate = Date.now();
  console.log('render_progress=' + progress);
}
// Effects renders stage source media in a private copy of the renderer bundle.
let bundleDir;
let serveUrl;
const prebuilt = process.env.RENDER_CAPTION_BUNDLE && rp(process.env.RENDER_CAPTION_BUNDLE);
if (prebuilt && !fs.existsSync(path.join(prebuilt, 'index.html'))) die('RENDER_CAPTION_BUNDLE is missing its renderer build.');
if (!videoEffects && prebuilt) {
  serveUrl = prebuilt;
} else {
  bundleDir = fs.mkdtempSync(path.join(args['bundle-parent'] ? rp(args['bundle-parent']) : os.tmpdir(), 'captainhub-bundle-'));
  const cleanup = () => { try { fs.rmSync(bundleDir, {recursive: true, force: true}); } catch {} };
  process.on('exit', cleanup);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanup(); process.exit(1); });
  if (prebuilt) {
    fs.cpSync(prebuilt, bundleDir, {recursive:true});
    serveUrl = bundleDir;
  } else {
    serveUrl = await bundleRenderer(bundleDir);
  }
}
if (videoEffects) {
  const { width, height, durationMs } = captions.video;
  const outputFrames = Math.max(1, Math.ceil(durationMs * outputFps / 1000 - 1e-6));
  const sourceFrames = Math.floor((outputFrames - 1) * sourceFps / outputFps) + 1;
  const pictures = path.join(bundleDir, 'public', 'effects-frames');
  fs.mkdirSync(pictures, {recursive:true});
  // Decode sequentially once, avoiding the compositor's timestamp seeks for every frame.
  const decode = promisify(execFile)(process.env.FFMPEG_PATH || 'ffmpeg', [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-nostats',
    '-protocol_whitelist', 'file,pipe', '-threads', '2', '-i', rp(args['source-video']),
    '-map', '0:v:0', '-an', '-filter_threads', '2',
    '-vf', `fps=${sourceFps}:start_time=0,tpad=stop_mode=clone:stop=${sourceFrames},scale=${width}:${height}${insert?':force_original_aspect_ratio=decrease:force_divisible_by=2':''},setsar=1`,
    '-frames:v', String(sourceFrames), '-threads', '2', ...(mask ? ['-pix_fmt', 'gray'] : ['-q:v', '2']),
    '-start_number', '0', path.join(pictures, mask ? '%06d.png' : '%06d.jpg'),
  ], {maxBuffer:8*1024*1024});
  createInterface({input:decode.child.stdout}).on('line', line => {
    if (line.startsWith('frame=')) report(.17 * Math.min(1, Number(line.slice(6)) / sourceFrames));
  });
  await decode;
  const last = String(sourceFrames - 1).padStart(6, '0') + (mask ? '.png' : '.jpg');
  if (!fs.existsSync(path.join(pictures, last))) die('FFmpeg could not decode enough video frames for the effects.');
  if(args['layout-media']){
    const assets=JSON.parse(fs.readFileSync(rp(args['layout-media']),'utf8'));
    for(const [id,{file,durationMs}] of Object.entries(assets)){
      const target=path.join(bundleDir,'public','layout-'+id);
      fs.mkdirSync(target,{recursive:true});
      await promisify(execFile)(process.env.FFMPEG_PATH||'ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-threads','2','-i',file,'-map','0:v:0','-an',
        '-t',String(durationMs/1000+1/outputFps),'-filter_threads','2','-vf',`fps=${outputFps},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`,
        '-threads','2','-q:v','3','-start_number','0',path.join(target,'%06d.jpg')]);
      layoutFrames[id]=fs.readdirSync(target).filter(name=>name.endsWith('.jpg')).length;
    }
  }
  if(videoEffects.some(clip=>clip.type.startsWith('reel-'))){
    fs.cpSync(path.resolve(here,'../public/reel-transitions'),path.join(bundleDir,'public','reel-transitions'),{recursive:true});
  }
  if (videoEffects.some(clip => usesFilmGrain(clip.type))) {
    fs.copyFileSync(path.resolve(here, '../public/film-grain.png'), path.join(bundleDir, 'public', 'film-grain.png'));
  }
}
const browser = await openBrowser('chrome', {logLevel:'error', ...options}).catch(error => {
  if (!error.message?.includes('while trying to connect to the browser')) throw error;
  return openBrowser('chrome', {logLevel:'error', ...options});
});
try {
  const composition = await selectComposition({serveUrl, id: videoEffects ? 'VideoEffects' : 'Captions', inputProps, logLevel: 'error', puppeteerInstance:browser});

  if (args.still != null) {
    const out = rp(args.png ?? args.out);
    fs.mkdirSync(path.dirname(out), {recursive: true});
    await renderStill({composition, serveUrl, inputProps, frame: Number(args.still), imageFormat: 'png', output: out, logLevel: 'error', puppeteerInstance:browser});
    console.log(JSON.stringify({out, frames: 1, seconds: +((Date.now() - t0) / 1000).toFixed(1)}));
  } else {
    const out = rp(args.out);
    fs.mkdirSync(path.dirname(out), {recursive: true});
    let frameRange = null;
    if (args.frames) {
      const [a, b] = args.frames.split('-').map(Number);
      frameRange = [a, b ?? a];
    }
    await renderMedia({
      composition,
      serveUrl,
      inputProps,
      ...(args['alpha-webm']
        ? {codec: 'vp8', pixelFormat: 'yuva420p', videoBitrate: '8M',
          ffmpegOverride: ({args: flags}) => {
            const encoder = flags.indexOf('libvpx');
            return encoder < 0 ? flags : [...flags.slice(0,encoder+1),'-deadline','realtime','-cpu-used','6',...flags.slice(encoder+1)];
          }}
        : videoEffects ? {codec:'h264', pixelFormat:'yuv420p', crf:17, x264Preset:'veryfast'}
        : {codec: 'prores', proResProfile: '4444', pixelFormat: 'yuva444p10le'}),
      imageFormat: videoEffects && !mask && !args['alpha-webm'] ? 'jpeg' : 'png',
      ...(videoEffects && !mask && !args['alpha-webm'] ? {jpegQuality:95} : {}),
      muted: true,
      overwrite: true,
      outputLocation: out,
      concurrency: args.concurrency ? Number(args.concurrency) : null,
      frameRange,
      ...(args.progress ? {onProgress: ({progress}) => report(videoEffects ? .17 + .83 * progress : progress)} : {}),
      logLevel: 'error',
      puppeteerInstance:browser,
    });
    const frames = frameRange ? frameRange[1] - frameRange[0] + 1 : composition.durationInFrames;
    console.log(JSON.stringify({out, frames, seconds: +((Date.now() - t0) / 1000).toFixed(1)}));
  }
} finally {
  await browser.close({silent:true});
}
