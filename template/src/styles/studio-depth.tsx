import React, {useId} from 'react';
import {Word, Xf, fontWithGlyphs, styleShadow} from '../engine';
import type {BigProps, PageProps, WordBox} from '../engine';
import {activeBig, fitTo, toF} from './behind-kit';

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * t * (10 + t * (-15 + t * 6));
};

const Big: React.FC<BigProps> = ({st, f, big, frame}) => {
  const id = useId().replace(/[^a-z\d-]/gi, '');
  const cue = big[activeBig(big, frame, f.fps)];
  const config = st.behind;
  if (!cue || !config) return null;
  const movement = st.anim.movement;
  const text = movement === 'rise' ? cue.text : cue.text.toUpperCase();
  const font = fontWithGlyphs(config.bigFont ?? st.font, text);
  const spacing = movement === 'arc' ? 0.045 : -0.012;
  const fit = fitTo(text, font, (config.bigWidth ?? 93) * f.W / 100, Math.min(f.H * 0.29, f.W * 0.34), spacing);
  const x = (50 + (cue.offset?.x ?? 0)) * f.W / 100;
  const y = ((config.bigY ?? 30) + (cue.offset?.y ?? 0)) * f.H / 100;
  const margin = fit.w / 2 + f.W * .03;
  const cx = Math.max(margin, Math.min(f.W - margin, x));
  const cy = Math.max(fit.cap * .9, Math.min(f.H - fit.cap * .9, y));
  const box: WordBox = {i: 0, text, font, fs: fit.fs, ls: spacing, left: cx - fit.w / 2, w: fit.w, cx, line: 0, baseline: cy + fit.cap / 2};
  const start = toF(cue.startMs, f.fps);
  const end = Math.max(start + 1, toF(cue.endMs, f.fps));
  const fade = Math.min(f.fps * 0.45, (end - start) * 0.48);
  const enter = smooth((frame - start + 0.5) / Math.max(1, fade));
  const leave = smooth((end - frame - 0.5) / Math.max(1, fade * 0.8));
  const remaining = 1 - enter;
  const opacity = Math.min(enter, leave);
  const dx = movement === 'drift' ? -f.W * 0.11 * remaining + f.W * 0.025 * (1 - leave) : 0;
  const dy = movement === 'rise' ? fit.cap * 0.55 * remaining : movement === 'echo' ? -fit.cap * 0.66 * remaining : 0;
  const scale = movement === 'arc' ? 1 - 0.22 * remaining : movement === 'echo' ? 1 + 0.1 * remaining : 1;
  const fill = config.bigColor ?? st.color;
  const filter = movement === 'drift' ? `drop-shadow(0 0 ${fit.cap * 0.1}px ${fill})`
    : movement === 'rise' && remaining > 0 ? `blur(${fit.cap * 0.032 * remaining}px)` : undefined;
  return <Xf ox={cx} oy={cy} dx={dx} dy={dy} scale={scale} opacity={opacity} filter={filter}>
    {movement === 'wipe' && <defs><clipPath id={id}><rect x={box.left - fit.fs / 10} y={0} width={(fit.w + fit.fs / 5) * enter} height={f.H}/></clipPath></defs>}
    <g transform={movement === 'arc' ? `rotate(${-11 * remaining} ${cx} ${cy})` : undefined}
      clipPath={movement === 'wipe' ? `url(#${id})` : undefined}>
      {movement === 'echo' && <Word box={box} fill={fill} opacity={remaining * 0.42} dy={-fit.cap * 0.28 * remaining}/>}
      <Word box={box} fill={fill}/>
    </g>
  </Xf>;
};

const Page: React.FC<PageProps> = ({st, f, page, L, since, left, ws}) => {
  const fade = Math.min(f.fps * 0.18, (since + left) * 0.28);
  const enter = smooth((since + 1) / Math.max(1, fade));
  const exit = smooth(left / Math.max(1, fade));
  return <Xf dy={L.fs * 0.28 * (1 - enter)} opacity={Math.min(enter, exit)} filter={styleShadow(st, f)}>
    {L.words.map(box => <Word key={box.i} box={box} fill={st.color}
      opacity={ws[box.i].state === 'upcoming' && !page.words[box.i].emphasis ? 0.72 : 1}/>)}
  </Xf>;
};

export const studioDepth = {Big, Page};
