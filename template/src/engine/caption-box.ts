import type {Style} from './types';
import {tintSolidPaint} from '../../../shared/template-colors.mjs';

export function captionBox(st: Style, x: number, y: number, width: number, height: number) {
  const w = width * (st.studio?.boxWidth ?? 1);
  const h = height * (st.studio?.boxHeight ?? 1);
  return {x:x+(width-w)/2, y:y+(height-h)/2, width:w, height:h};
}

export function boxFill(st: Style, original: string) {
  const tint = st.studio?.frameTint;
  if (!tint) return original;
  return tintSolidPaint(original,tint);
}

export function resizeCaptionBox(st: Style, {x,y,w,h}: {x:number;y:number;w:number;h:number}) {
  const box = captionBox(st,x,y,w,h);
  return {x:box.x,y:box.y,w:box.width,h:box.height};
}
