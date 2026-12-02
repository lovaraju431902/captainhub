import React from 'react';
import type {PageProps} from '../engine';

export type LyricBounds = {x: number; y: number; width: number; height: number};

export function LyricBox({st, f, boxes, children}: Pick<PageProps, 'st' | 'f'> & {
  boxes: LyricBounds[];
  children: React.ReactNode;
}) {
  const left = Math.min(...boxes.map(box => box.x));
  const top = Math.min(...boxes.map(box => box.y));
  const width = Math.max(...boxes.map(box => box.x + box.width)) - left;
  const height = Math.max(...boxes.map(box => box.y + box.height)) - top;
  const pad = Math.min(f.W, f.H) * .021;
  const scale = Math.min(1, f.W * .72 / (width + 2 * pad), f.H * .30 / (height + 2 * pad));
  const anchorX = f.W * (st.position.x ?? 50) / 100;
  const anchorY = f.H * st.position.y / 100;
  const color = st.studio?.backdrop;
  return <g transform={`translate(${anchorX} ${anchorY}) scale(${scale}) translate(${-left - width / 2} ${-top - height / 2})`}>
    {color ? <rect data-lyric-box="" x={left - pad} y={top - pad} width={width + 2 * pad} height={height + 2 * pad} rx={pad * .55} fill={color} /> : null}
    {children}
  </g>;
}
