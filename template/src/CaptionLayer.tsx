import React, {useId, useMemo} from 'react';
import {CaptionsFile, Layer, Style, f30, frameInfo, layoutPage, pageStyle, pageTimings, wordStates, Legible, legibilityFor, resolvePalette, Plate, Word, WordPaint, layerMotion, needsWordClock, WordClockContext, isRtl} from './engine';
import {REGISTRY} from './styles';
import {cueMotion, wordAnimationPose} from '../../shared/caption-transitions.mjs';
import {captionSettle} from '../../shared/caption-settle.mjs';
import {canvasArtwork} from '../../shared/canvas-backgrounds.mjs';
import {captionBox} from './engine/caption-box';
import {captionBoxOpacity} from './engine/cue-motion';
import {isStyledOverlay, styledOverlaySections} from '../../shared/styled-overlays.mjs';
import {hasBehindOverlays, overlayPlacement} from '../../shared/overlay-motion.mjs';

// These layouts combine a phrase into a single title or lyric graphic. Word timing needs individual glyph runs.
const phraseOnly = new Set(['title','billboard','downbeat']);
const lyrics = new Set(['billboard', 'downbeat', 'chalkline', 'singalong']);

export type CaptionLayerProps = {captions: CaptionsFile; style: Style; layer: Layer; frame: number; motionFrame?: number; reducedMotion?: boolean; width: number; height: number; fps: number};

export const CaptionLayer: React.FC<CaptionLayerProps> = props => {
  const {captions,layer,frame,motionFrame=frame,width,height,fps}=props;
  const canvasId = useId().replace(/[^a-z\d-]/gi,'');
  const canvas = layer==='mask' ? undefined : captions.canvas;
  const splitArtwork = hasBehindOverlays(canvas);
  const ms = motionFrame*1000/fps;
  const fontStyle = {uploadedFont:captions.uploadedOverlayFont,uploadedFonts:captions.uploadedOverlayFonts};
  const styled = useMemo(()=>styledOverlaySections(canvas?.overlays,captions.video,{uploadedFont:captions.uploadedOverlayFont,
    uploadedFonts:captions.uploadedOverlayFonts}),[canvas,captions.video,captions.uploadedOverlayFont,captions.uploadedOverlayFonts]);
  const draw = (markup: string, key?: number) => markup && <Plate key={key} f={frameInfo(width,height,fps)} responsive={captions.studio}>
    <g transform={`scale(${width/100} ${height/100})`} dangerouslySetInnerHTML={{__html:markup}}/>
  </Plate>;
  const artwork = canvasArtwork(layer==='behind' ? undefined : styled.length || splitArtwork ? {...canvas,overlays:undefined} : canvas,'canvas-'+canvasId,ms,width/height,fontStyle);
  const entry = captions.sequence?.find(item => frame>=msFrame(item.startMs,fps) && frame<Math.max(msFrame(item.startMs,fps)+1,msFrame(item.endMs,fps)));
  const section = entry && captions.sections?.[entry.section];
  return <>
    {draw(artwork)}
    {(styled.length > 0 || splitArtwork) && canvas?.overlays?.map((item,index)=>{
      if (layer!=='all' && Boolean(layer==='behind')!==Boolean(item.kind==='text' && item.behindPerson)) return null;
      if (ms < item.start || ms >= item.end) return null;
      if (!isStyledOverlay(item)) return draw(canvasArtwork({overlays:[item],overlayGroups:canvas.overlayGroups},'canvas-'+canvasId+'-'+index,ms,width/height,fontStyle,index),index);
      const section = item.countMs ? styledOverlaySections([item],captions.video,fontStyle,ms)[0]?.composition :
        styled.find(entry=>entry.index===index)?.composition;
      if (!section) return null;
      const place=overlayPlacement(item,canvas.overlayGroups,ms,width/height);
      return <div key={item.id ?? index} data-styled-overlay={item.id} style={{position:'absolute',inset:0,pointerEvents:'none',
        transformOrigin:'center',transform:`translate(${place.x-50}%,${place.y-50}%) rotate(${place.rotation}deg) skewX(${place.shear}deg) scale(${place.sx*(item.widthScale??100)/100},${place.sy*(item.heightScale??100)/100})`}}>
        <CaptionPage {...props} {...section} layer="all"/>
      </div>;
    })}
    {section ? <CaptionPage {...props} {...section}/> : !captions.sequence && <CaptionPage {...props}/>}
  </>;
};
const CaptionPage: React.FC<CaptionLayerProps> = ({captions, style: preset, layer, frame, motionFrame = frame, reducedMotion, width, height, fps}) => {
  const st = useMemo(() => resolvePalette(preset, (captions as any).palette), [preset, captions]);
  const f = useMemo(() => frameInfo(width, height, fps), [width, height, fps]);
  const def = REGISTRY[st.anim?.type] ?? REGISTRY[st.name];
  const timings = useMemo(() => pageTimings(captions.pages, fps, !captions.studio && def?.minShow ? f30(def.minShow, fps) : 0, !!captions.beats), [captions, fps, def]);
  const wantPage = layer === 'all' || layer === 'front' || (layer === 'mask' && !!def?.hasMask) ||
    (layer === 'behind' && st.reference?.rows.some(row => row.behind));
  const idx = wantPage ? timings.findIndex(t => frame >= t.s && frame < t.e) : -1;
  const cue = captions.pages[idx];
  const currentStyle = useMemo(() => {
    if (!cue) return st;
    const next = pageStyle(st,cue);
    const prefs = cue.transitions;
    if (!next.recipe || !prefs) return next;
    return {...next,recipe:{...next.recipe,
      ...(prefs.in !== 'default' || prefs.wordEffect ? {enter:{...next.recipe.enter,kind:'none'}, upcoming:{...next.recipe.upcoming,opacity:1}} : {}),
      ...(prefs.out !== 'none' ? {exit:{...next.recipe.exit,kind:'cut'}} : {}),
    }};
  }, [st, cue]);
  const layout = useMemo(() => cue && def ? layoutPage(cue, currentStyle, f, {...def.layout?.(st, f), specs: def.spec?.(cue, st)}) : null, [cue, currentStyle, def, f, st]);
  if (!def) throw new Error(`no style registered for "${st.anim?.type ?? st.name}"`);

  const mask = layer === 'mask';
  const shift = (offset?: {x: number; y: number}) => offset ? `translate(${offset.x * width / 100} ${offset.y * height / 100})` : undefined;
  const Big = def.Big;
  const allBig = captions.big ?? [];
  const big = layer === 'all' ? allBig : layer === 'behind' ? allBig.filter(b => !b.front) : layer === 'front' ? allBig.filter(b => b.front) : [];
  const currentBig = captions.studio ? big.find(word => frame >= msFrame(word.startMs, fps) && frame < Math.max(msFrame(word.endMs, fps), msFrame(word.startMs, fps) + 1)) : undefined;
  const t = timings[idx];
  const Page = def.Page;
  const padding = layout ? layout.fs * 0.22 : 0;
  const seconds = t ? (motionFrame - t.s) / fps : 0;
  const transition = cue?.transitions && cue.transitions.in !== 'default' ? undefined : st.studio?.transition;
  const enter = transition ? 1 - Math.pow(1 - Math.min(1, (seconds + 1 / fps) / 0.25), 3) : 1;
  const float = st.studio?.motion === 'float' ? Math.sin(seconds * 2 * Math.PI / 1.7) * height * 0.012 : 0;
  const rise = transition === 'rise' ? (1 - enter) * height * 0.035 : 0;
  const bounce = st.studio?.motion === 'pulse' ? 1 + Math.sin(seconds * 2 * Math.PI) * 0.035 : 1;
  const zoom = transition === 'zoom' ? 0.78 + enter * 0.22 : 1;
  const cx = layout?.cx ?? width / 2;
  const cy = layout?.cy ?? height / 2;
  const move = (y: number, scale: number, x = cx, centerY = cy) =>
    `translate(0 ${float + rise + y}) translate(${x} ${centerY}) scale(${bounce * zoom * scale}) translate(${-x} ${-centerY})`;
  const captionScale = st.studio?.scale ?? 1;
  const scaleStyle: React.CSSProperties | undefined = captionScale === 1 ? undefined :
    {transform: `scale(${captionScale})`, transformBox: 'fill-box', transformOrigin: 'center'};
  const effect = st.studio?.effect === 'glow'
    ? `drop-shadow(0 0 ${height * 0.008}px #b39bff) drop-shadow(0 0 ${height * 0.004}px #cbb7ff)`
    : st.studio?.effect === 'outline' || st.studio?.outline
      ? 'drop-shadow(1px 1px 1px #111) drop-shadow(-1px -1px 1px #111)'
      : undefined;
  const prefs = cue?.transitions;
  const rtl = cue?.words.some(word => isRtl(word.text)) ?? false;
  const wordClock = cue && prefs && t && needsWordClock(prefs) ? {prefs,frame:motionFrame,fps,timing:t,cue,rtl,reducedMotion} : null;
  const settle = (start: number, end: number, custom?: typeof prefs) => captionSettle(motionFrame, start, end, fps, {
    enter: !!captions.studio && !reducedMotion && !st.studio?.transition && (!custom || custom.in === 'default') && !custom?.word && !custom?.wordEffect,
    exit: !!captions.studio && !reducedMotion && !custom,
    subtle: lyrics.has(st.anim?.type),
  });
  const pageMotion = settle(t?.s ?? 0, t?.e ?? 0, prefs);
  const bigStart = currentBig ? msFrame(currentBig.startMs, fps) : 0;
  const bigEnd = currentBig ? Math.max(msFrame(currentBig.endMs, fps), bigStart + 1) : 0;
  const bigMotion = settle(bigStart, bigEnd, currentBig?.transitions);
  const pagePose = prefs && t && !prefs.word
    ? layerMotion(cueMotion(prefs,motionFrame,t.s,t.e,fps),layout?.fs ?? height*.07,rtl,cue?.words.map(w=>w.text).join(' ').length)
    : undefined;
  const headlineEffect = currentBig?.transitions?.wordEffect;
  const headlinePose = headlineEffect && currentBig ? wordAnimationPose(headlineEffect,motionFrame*1000/fps,
    currentBig.wordStartMs ?? currentBig.startMs,currentBig.wordEndMs ?? currentBig.endMs,currentBig.endMs) : undefined;
  const bigPose = currentBig?.transitions ? layerMotion(cueMotion(currentBig.transitions,frame,
    msFrame(currentBig.startMs,fps),Math.max(msFrame(currentBig.startMs,fps)+1,msFrame(currentBig.endMs,fps)),fps),
    height*.16,isRtl(currentBig.text),currentBig.text.length) : undefined;
  return (
    <Plate f={f} mask={mask} responsive={captions.studio}>
      {big.length > 0 && Big && st.behind?.enabled ? <g data-caption-big="" transform={[st.anim?.type === 'studio-depth' ? undefined : shift(currentBig?.offset), move(bigMotion.y * height * .11, bigMotion.scale, width / 2, height * (st.behind.bigY ?? 50) / 100)].filter(Boolean).join(' ')} opacity={enter * bigMotion.opacity} style={{filter: effect}}>
        <g style={scaleStyle}>
        <g style={bigPose}><g style={headlineEffect ? !headlinePose ? {opacity:0} : reducedMotion ? undefined : layerMotion(headlinePose,height*.16,isRtl(currentBig?.text ?? '')) : undefined}>
        <WordPaint.Provider value={currentBig?.color ? [{text: currentBig.text, color: currentBig.color}] : []}>
          <Big st={st} f={f} big={big} frame={frame} captions={captions} layer={layer} />
        </WordPaint.Provider>
        </g></g>
        </g>
      </g> : null}
      {cue && layout && t ? <g data-caption-page="" transform={[shift(cue.offset), move(pageMotion.y * layout.fs, pageMotion.scale)].filter(Boolean).join(' ')} opacity={enter * pageMotion.opacity} style={{filter: effect}}>
        <g style={scaleStyle}>
        <g style={pagePose}>
        {!mask && layer !== 'behind' && st.studio?.backdrop && (!lyrics.has(st.anim?.type) || (wordClock && phraseOnly.has(st.anim?.type))) ? <rect data-caption-box="" {...captionBox(st,layout.left-padding,layout.top-padding,layout.blockW+2*padding,layout.blockH+2*padding)} rx={padding}
          opacity={captionBoxOpacity(wordClock,0)} fill={st.studio.backdrop} stroke={st.studio.boxBorder} strokeWidth={layout.fs*.035} /> : null}
        <WordPaint.Provider value={cue.words}>
        <WordClockContext.Provider value={wordClock}>
          <Legible lg={legibilityFor(captions, st, idx)} f={f} L={layout} since={frame - t.s} left={t.e - frame} pageIndex={idx}>
            {wordClock && phraseOnly.has(st.anim?.type)
              ? layout.words.map(box => <Word key={box.i} box={box} fill={cue.words[box.i].emphasis ? st.emphasis?.color ?? st.color : st.color}/>)
              : <Page st={currentStyle} f={f} page={cue} pageIndex={idx} L={layout} t={t} frame={frame} since={frame - t.s} left={t.e - frame} ws={wordStates(t, frame)} mode={mask ? 'mask' : 'visible'} captions={captions} layer={layer} />}
          </Legible>
        </WordClockContext.Provider>
        </WordPaint.Provider>
        </g>
        </g>
      </g> : null}
    </Plate>
  );
};
const msFrame = (ms: number, fps: number) => Math.floor(ms * fps / 1000 + 1e-6);

