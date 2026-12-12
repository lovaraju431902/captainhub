import React, {createContext, useContext, useId, useLayoutEffect, useRef, useState} from 'react';
import {cueMotion, graphemeSlices, identity, isLetterAnimation, letterAnimationPose, transitionPose, wordAnimationPose} from '../../../shared/caption-transitions.mjs';
import type {PageTiming} from './time';
import type {CPage, CueTransitions} from './types';

type Pose = typeof identity;
type WordClock = {prefs: CueTransitions; frame: number; fps: number; timing: PageTiming; cue:CPage; rtl: boolean; reducedMotion?:boolean};
export const WordClockContext = createContext<WordClock | null>(null);
const shaped = (prefs: CueTransitions) => prefs.in === 'arc' || prefs.in === 'wave';

export function captionBoxOpacity(clock: WordClock | null, index: number) {
  if (!clock || (!clock.prefs.word && !clock.prefs.wordEffect)) return 1;
  const word = clock.cue.words[index];
  const start = clock.timing.wordS[index];
  if (!word || start === undefined) return 1;
  const elapsed = clock.prefs.wordEffect ? clock.frame * 1000 / clock.fps - word.startMs :
    (clock.frame - start) * 1000 / clock.fps;
  if (elapsed < 0) return 0;
  if (clock.reducedMotion) return 1;
  return 1 - (1 - Math.min(1,(elapsed + 1000 / clock.fps) / 135)) ** 3;
}

export function layerMotion(pose: Pose, size: number, rtl = false, steps = 0): React.CSSProperties | undefined {
  if (pose === identity) return undefined;
  const reveal = steps && !pose.smoothReveal ? Math.ceil(steps * pose.reveal) / steps : pose.reveal;
  const clipped = (1 - reveal) * 100;
  return {
    opacity: pose.opacity,
    transformBox:'fill-box', transformOrigin:'center',
    transform: `translate(${pose.x*size}px,${pose.y*size}px) rotate(${pose.rotation}deg) scale(${pose.sx},${pose.sy})`,
    filter: pose.blur ? `blur(${pose.blur*size}px)` : undefined,
    clipPath: reveal < 1 ? rtl ? `inset(-20% -14% -20% ${clipped}%)` : `inset(-20% ${clipped}% -20% -14%)` : undefined,
    ...(pose.draw ? {stroke:'#ffffff',strokeWidth:pose.draw*size*.021,paintOrder:'stroke'} : {}),
  };
}

export function needsWordClock(prefs?: CueTransitions) {
  return Boolean(prefs && (prefs.wordEffect || prefs.word || shaped(prefs)));
}

type LetterSlice = {x:number; y:number; w:number; h:number; cx:number; cy:number; matrix:string; rtl:boolean};

// Clip the already shaped SVG word so ligatures, combining marks and template fills stay intact.
function measureLetters(source: SVGGElement, value: string): LetterSlice[] {
  const text = source.querySelector('text');
  const wordMatrix = source.getCTM();
  const textMatrix = text?.getCTM();
  if (!text || text.textContent !== value || !wordMatrix || !textMatrix) return [];
  const toWord = wordMatrix.inverse().multiply(textMatrix);
  const {x,y,width,height} = text.getBBox();
  const total = text.getNumberOfChars();
  const utf16 = total === value.length;
  if (!width || !height || (!utf16 && total !== Array.from(value).length)) return [];
  let char = 0;
  const centers = graphemeSlices(value).map(({segment}) => {
    const start = char;
    char += utf16 ? segment.length : Array.from(segment).length;
    const first = text.getStartPositionOfChar(start).x;
    const last = text.getEndPositionOfChar(char-1).x;
    return (first+last)/2;
  });
  const rtl = centers[0] > centers[centers.length-1];
  const ordered = rtl ? [...centers].reverse() : centers;
  if (ordered.some((center,i) => !Number.isFinite(center) || (i>0 && center<=ordered[i-1]))) return [];
  const pad = height*.35;
  const matrix = `matrix(${toWord.a} ${toWord.b} ${toWord.c} ${toWord.d} ${toWord.e} ${toWord.f})`;
  const slices = ordered.map((center,i) => {
    const left = i === 0 ? x-pad : (ordered[i-1]+center)/2;
    const right = i === ordered.length-1 ? x+width+pad : (center+ordered[i+1])/2;
    const midY = y+height/2;
    const cx = toWord.a*center+toWord.c*midY+toWord.e;
    const cy = toWord.b*center+toWord.d*midY+toWord.f;
    return {x:left,y:y-pad,w:right-left,h:height+pad*2,cx,cy,matrix,rtl};
  });
  return rtl ? slices.reverse() : slices;
}

const LetterMotion: React.FC<{value:string; size:number; poses:(Pose|null)[]; fallback:Pose|null; rtl:boolean; children:React.ReactNode}> =
  ({value,size,poses,fallback,rtl,children}) => {
    const id = 'letters-' + useId().replace(/[^a-zA-Z0-9_-]/g,'');
    const source = useRef<SVGGElement>(null);
    const [slices,setSlices] = useState<LetterSlice[] | null>(null);
    useLayoutEffect(() => {
      if (!source.current) return;
      const measured = measureLetters(source.current,value);
      if (JSON.stringify(measured) !== JSON.stringify(slices)) setSlices(measured);
    });
    return <>
      <g opacity={slices?.length ? 0 : (fallback ? 1 : 0)} style={slices?.length || !fallback ? undefined : layerMotion(fallback,size,rtl)}>
        <g id={id} ref={source}>{children}</g>
      </g>
      {slices?.map((slice,i) => {
        const pose = poses[i];
        if (!pose || !pose.opacity) return null;
        const {x,y,w,h,cx,cy,matrix,rtl} = slice;
        const clip = id+'-'+i;
        const offset = rtl ? w*(1-pose.reveal) : 0;
        return <g key={clip} opacity={pose.opacity} style={pose.blur ? {filter:`blur(${pose.blur*size}px)`} : undefined}
          transform={`translate(${pose.x*size} ${pose.y*size}) translate(${cx} ${cy}) rotate(${pose.rotation}) scale(${pose.sx} ${pose.sy}) translate(${-cx} ${-cy})`}>
          <clipPath id={clip}><rect x={x+offset} y={y} width={w*pose.reveal} height={h} transform={matrix}/></clipPath>
          <use href={`#${id}`} clipPath={`url(#${clip})`} />
        </g>;
      })}
    </>;
  };

export const MotionWord: React.FC<{index:number; size:number; text?:string; children:React.ReactNode}> = ({index,size,text,children}) => {
  const clock = useContext(WordClockContext);
  if (!clock || clock.timing.wordS[index] === undefined) return <>{children}</>;
  const {prefs, frame, fps, timing, rtl} = clock;
  if (prefs.wordEffect) {
    const word = clock.cue.words[index];
    if (!word) return <>{children}</>;
    const effect = prefs.wordEffect;
    const at = frame*1000/fps;
    const pose = wordAnimationPose(effect,at,word.startMs,word.endMs,clock.cue.endMs,index);
    if (!clock.reducedMotion && text && isLetterAnimation(effect) && at >= word.startMs && pose !== identity) {
      const count = graphemeSlices(text).length;
      if (count > 1) {
        const poses = Array.from({length:count},(_,i) => letterAnimationPose(effect,at,word.startMs,word.endMs,clock.cue.endMs,i,count));
        return <LetterMotion value={text} size={size} poses={poses} fallback={pose} rtl={rtl}>{children}</LetterMotion>;
      }
    }
    if (clock.reducedMotion && at >= word.startMs) return <>{children}</>;
    if (!pose) return null;
    return <g style={clock.reducedMotion ? undefined : layerMotion(pose,size,rtl)}>{children}</g>;
  }
  const inTime = timing.wordS[index];
  const outTime = timing.wordE[index];
  let pose = identity;
  if (prefs.word) {
    if (frame < inTime || (prefs.out !== 'none' && frame >= outTime)) return null;
    pose = cueMotion(prefs,frame,inTime,outTime,fps);
  }
  if (shaped(prefs)) {
    const count = timing.wordS.length;
    const x = count > 1 ? index/(count-1)*2-1 : 0;
    const elapsed = Math.max(0,Math.min(1,(frame-timing.s+.5)/Math.max(1,Math.min(fps*.45,(timing.e-timing.s)*.45))));
    const strength = transitionPose(prefs.in,elapsed).opacity;
    const wave = prefs.in === 'wave';
    const y = wave ? Math.sin(x*2.6+frame/fps*2.4)*.29 : x*x*.40-.20;
    pose = {...pose,y:pose.y+y*strength,rotation:pose.rotation+(wave ? Math.cos(x*2.6+frame/fps*2.4)*9 : x*11)*strength};
  }
  return <g style={layerMotion(pose,size,rtl,text ? Array.from(text).length : 0)}>{children}</g>;
};
