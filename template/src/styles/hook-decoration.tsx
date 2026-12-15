import React, {useContext} from 'react';
import {MotionWord, Word, useWordPaint} from '../engine';
import type {PageProps, WordBox} from '../engine';
import {captionBox, boxFill} from '../engine/caption-box';
import {captionBoxOpacity, WordClockContext} from '../engine/cue-motion';
import {recolorTemplatePaint} from '../../../shared/template-colors.mjs';

export const Stops: React.FC<{colors: string[]}> = ({colors}) =>
  <>{colors.map((color,i) => <stop key={i} stopColor={color} offset={i/(colors.length-1)}/>)}</>;

export const ThreeCards: React.FC<{layout: PageProps['L']; frame: PageProps['f']; id: string; st:PageProps['st']}> = ({layout:L,frame:f,id,st}) => {
  const clock = useContext(WordClockContext);
  const margin = f.W*.095;
  const gap = Math.min(L.fs*.36,f.W*.035);
  const width = (f.W - 2*margin - (L.lines.length-1)*gap)/L.lines.length;
  const height = Math.min(width*1.38,f.H*.37);
  const top = L.cy-height/2;
  const colors = ['#0a080dcc','#120910ee','#4c111bf0'];
  const palette = st.studio?.frameTint
    ? recolorTemplatePaint({plateGradient:colors},st.studio.frameTint,'plateGradient').plateGradient ?? colors
    : colors;
  return <>
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <Stops colors={palette}/>
    </linearGradient></defs>
    {L.lines.map((line,i) => {
      const left = L.cx - (f.W - 2*margin)/2 + i*(width+gap);
      const size = Math.min(width*.68,height*.49);
      const parts = line.idx.length > 1
        ? [line.idx.slice(0,Math.floor(line.idx.length/2)),line.idx.slice(Math.floor(line.idx.length/2))]
        : [line.idx];
      const textRows = parts.map(part => {
        const words = part.map(index => L.words[index]);
        const left = Math.min(...words.map(word => word.left));
        const right = Math.max(...words.map(word => word.left+word.w));
        return {words,center:(left+right)/2,width:right-left};
      });
      const scale = Math.min(1,(width*.84)/Math.max(...textRows.map(row=>row.width)),height*.13/L.fs);
      const box = captionBox(st,0,0,width,height);
      const corner = Math.min(box.width*.12,box.height*.10);
      const border = st.studio?.boxBorder ?? '#fff';
      return <g key={i} transform={`translate(${left} ${top})`}>
        <g opacity={captionBoxOpacity(clock,line.idx[0])}>
          <rect data-caption-box="" {...box} fill={`url(#${id})`} stroke={border} strokeWidth={Math.max(1,L.fs*.031)}/>
          <path transform={`translate(${box.x} ${box.y})`} d={`M0 0 H${corner} L0 ${corner}Z M${box.width} ${box.height} h${-corner} l${corner} ${-corner}Z`} fill={border}/>
          <text x={width/2} y={height*.59} textAnchor="middle" fontFamily='"Inter Bold"' fontWeight={700} fontSize={size*1.42}
          fill="none" stroke="#fff" strokeWidth={Math.max(.8,L.fs*.03)}>{i+1}</text>
        </g>
        {textRows.map(({words,center},j) => <g key={j}
          transform={`translate(${width/2} ${height*(textRows.length === 1 ? .81 : .77+j*.10)}) scale(${scale}) translate(${-center} ${-line.baseline})`}>
          {words.map(word => <Word key={word.i} box={word} fill="#fff"/>)}
        </g>)}
      </g>;
    })}
  </>;
};

export const HookFrame: React.FC<{mode:'marketing'|'formula'; layout:PageProps['L']; id:string; st:PageProps['st']}> = ({mode,layout:L,id,st}) => {
  const padding = L.fs*.53;
  const {x:left,y:top,width,height} = captionBox(st,L.left-padding,L.top-padding*.48,L.blockW+padding*2,L.blockH+padding);
  const marker = L.fs*.22;
  return <>
    {mode === 'marketing' && <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stops colors={['#a6ba3f','#3a442a','#101316','#95af3b']}/>
    </linearGradient></defs>}
    <rect data-caption-box="" x={left} y={top} width={width} height={height} rx={L.fs*(mode === 'marketing'?.5:.38)}
      fill={boxFill(st,'#09080caf')} stroke={st.studio?.boxBorder ?? (mode === 'marketing' ? `url(#${id})` : '#414046')} strokeWidth={L.fs*.032}/>
    {mode === 'formula' && [[L.cx,top],[L.cx,top+height],[left,top+height/2],[left+width,top+height/2]].map(([x,y],i) =>
      <rect key={i} x={x-marker/2} y={y-marker/2} width={marker} height={marker} fill="#ff8a1d"/>)}
  </>;
};

export const CurvedWord: React.FC<{box:WordBox; fill:string; id:string;preservePaint?:boolean}> = ({box,fill,id,preservePaint}) => {
  const color = useWordPaint(box,fill,preservePaint);
  const y = box.baseline;
  const x = box.left;
  const width = Math.max(box.w*1.23,box.fs*1.2);
  return <MotionWord index={box.i} size={box.fs} text={box.text}>
    <defs><path id={id} d={`M${x} ${y-box.fs*.55} Q${x+width*.78} ${y-box.fs*.72} ${x+width} ${y+box.fs*.75}`}/></defs>
    <text fontFamily={`"${box.font.family}"`} fontWeight={box.font.weight} fontSize={box.fs} fill={color}>
      <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{box.text}</textPath>
    </text>
  </MotionWord>;
};
