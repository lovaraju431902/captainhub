import React, {createContext, useContext} from 'react';
import {cueMotion, identity, transitionPose} from '../../../shared/caption-transitions.mjs';
import type {PageTiming} from './time';
import type {CueTransitions} from './types';

type Pose = typeof identity;
type WordClock = {prefs: CueTransitions; frame: number; fps: number; timing: PageTiming; rtl: boolean};
export const WordClockContext = createContext<WordClock | null>(null);
const shaped = (prefs: CueTransitions) => prefs.in === 'arc' || prefs.in === 'wave';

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
  return Boolean(prefs && (prefs.word || shaped(prefs)));
}

export const MotionWord: React.FC<{index:number; size:number; text?:string; children:React.ReactNode}> = ({index,size,text,children}) => {
  const clock = useContext(WordClockContext);
  if (!clock || clock.timing.wordS[index] === undefined) return <>{children}</>;
  const {prefs, frame, fps, timing, rtl} = clock;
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
