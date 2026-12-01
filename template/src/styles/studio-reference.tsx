import React, {useId} from 'react';
import {Word, Xf, easeOut, f30, inkBounds, styleShadow} from '../engine';
import type {PageProps, ReferenceRow, StyleDef} from '../engine';
import {CurvedWord,HookFrame,Stops,ThreeCards} from './hook-decoration';

const rowOf = (rows: ReferenceRow[], line = 0) => rows[Math.min(line, rows.length - 1)];

const Page: React.FC<PageProps> = ({st, f, page, L, since, left, ws}) => {
  const id = useId().replace(/[^a-z\d-]/gi, '');
  if (!st.reference) return null;
  const {rows, frame, hook, hookFrame, cards, list, roof} = st.reference;
  const enter = page.transitions && page.transitions.in !== 'default' ? 1 : easeOut((since + 1) / f30(8, f.fps));
  const leave = page.transitions ? 1 : easeOut(left / f30(5, f.fps));
  return <Xf opacity={Math.min(enter, leave)} dy={(1 - enter) * L.fs * .24} filter={styleShadow(st, f)}>
    {frame && <rect x={L.left - L.fs * .48} y={L.top - L.fs * .45} width={L.blockW + L.fs * .96}
      height={L.blockH + L.fs * .95} fill="#15151ad0" stroke="#b3d35c" strokeWidth={L.fs * .035} rx={L.fs * .08}/>}
    {hookFrame && <HookFrame mode={hookFrame} layout={L} id={id+'-frame'}/>}
    {cards ? <ThreeCards layout={L} frame={f} id={id+'-cards'}/> : L.lines.map((line, i) => {
      const row = rowOf(rows, page.words[line.idx[0]].line);
      const first = L.words[line.idx[0]];
      const stretch = Math.min(row.stretch ?? 1, f.W*.94/Math.max(line.w,1));
      const limit = Math.max(0,(f.W*.94-line.w*stretch)/2);
      const x = hook ? Math.max(-limit,Math.min(limit,(row.x ?? 0) * Math.max(L.fs*4,L.blockW-line.w))) : L.fs * (row.x ?? 0) * 5;
      const bounds = st.reference!.regional ? line.idx.map(index => {
        const box = L.words[index];
        const ink = inkBounds(box.text,box.font,box.fs);
        return { top:box.baseline-ink.ascent,bottom:box.baseline+ink.descent };
      }) : [];
      const y = bounds.length ? Math.min(...bounds.map(b => b.top))-L.fs*.16 : first.baseline - first.fs * .79;
      const height = bounds.length ? Math.max(...bounds.map(b => b.bottom))-y+L.fs*.16 : first.fs * 1.03;
      const gradient = `${id}-paint-${i}`;
      const cy = y+height/2;
      const cx = line.left+line.w/2;
      const pad = L.fs * .32;
      const wide = list ? Math.max(L.blockW+2*pad,f.W*.36) : line.w+2*pad;
      const bx = cx-wide/2;
      const color = row.gradient ? `url(#${gradient})` : row.color ?? st.color;
      const reveal = row.reveal ? Math.min(1,Math.max(0,(since+f30(2,f.fps))/f30(14,f.fps))) : 1;
      const transform = (x || stretch !== 1 || row.angle) ? `translate(${x} 0) translate(${cx} ${cy}) rotate(${row.angle ?? 0}) scale(${stretch} 1) translate(${-cx} ${-cy})` : undefined;
      return <g key={i} transform={transform}>
        {row.gradient && <defs><linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1={line.left} y1={y}
          x2={row.gradientAcross ? line.left+line.w : line.left} y2={row.gradientAcross ? y : y+height}>
          <Stops colors={row.gradient}/>
        </linearGradient></defs>}
        {row.plateGradient && <defs><linearGradient id={gradient+'-box'} x1="0" x2="1" y1="0" y2="0"><Stops colors={row.plateGradient}/></linearGradient></defs>}
        {(row.plate || row.plateGradient || list) && <rect x={bx} y={y} width={wide * reveal} height={height}
          rx={L.fs * (row.radius ?? (list ? .21 : .02))} stroke={list ? '#414046' : undefined} strokeWidth={L.fs*.026}
          fill={row.plateGradient ? `url(#${gradient}-box)` : row.plate ?? '#131017a0'}/>}
        {row.ghost && <text x={cx} y={first.baseline-L.fs*.14} textAnchor="middle" fontFamily={`"${row.font.family}"`}
          fontWeight={row.font.weight} fontSize={Math.min(wide/row.ghost.length*1.62,L.fs*2.25)}
          fill="none" stroke="#50b318" strokeWidth={L.fs*.035} opacity={.67}>{row.ghost}</text>}
        {reveal < 1 && <defs><clipPath id={gradient+'-wipe'}><rect x={bx} y={y-L.fs*.25} width={wide*reveal} height={height+L.fs*.5}/></clipPath></defs>}
        <g clipPath={reveal < 1 ? `url(#${gradient}-wipe)` : undefined}>
        <g style={{filter: row.glow ? `drop-shadow(0 0 ${L.fs * .28}px ${row.glow})`
          : row.hardShadow ? `drop-shadow(${L.fs*.10}px ${L.fs*.10}px 0 #251703)` : undefined,
          stroke:row.stroke,strokeWidth:row.strokeWidth ? L.fs*row.strokeWidth : undefined,paintOrder:row.stroke ? 'stroke fill' : undefined}}>
          {line.idx.map((index,j) => {
            const box = L.words[index];
            if (row.curve && line.idx.length === 1 && /^[\p{Script=Latin}\p{Punctuation}]+$/u.test(box.text)) {
              return <CurvedWord key={index} box={box} id={gradient+'-curve'} fill={color}/>;
            }
            const gap = row.justify && line.idx.length > 1 ? (L.blockW-line.w)/(line.idx.length-1) : 0;
            const dx = gap*(j-(line.idx.length-1)/2);
            return <Word key={index} box={box} dx={dx}
              opacity={st.reference!.karaoke ? (ws[index].state === 'upcoming' ? .46 : 1)
                : st.reference!.build && !page.transitions?.word && (page.transitions?.in ?? 'default') === 'default'
                  ? (ws[index].state === 'upcoming' ? .12 : 1) : 1}
              fill={color}/>;
          })}
        </g>
        </g>
        {row.strike && <path d={`M${line.left-pad/2} ${cy} H${line.left+line.w+pad/2}`} stroke={row.strike} strokeWidth={Math.max(1,L.fs*.06)}/>}
        {list && <path d={`M${bx+wide*.29} ${y+height-L.fs*.055} h${wide*.42}`} stroke="#fff126" strokeWidth={L.fs*.042}
          style={{filter:`drop-shadow(0 0 ${L.fs*.13}px #f5c629)`}}/>}
        {row.reveal && <path d={`M${bx+wide*reveal} ${y-L.fs*.13} v${height+L.fs*.26}`} stroke="#fff9e9" strokeWidth={L.fs*.038}/>}
        {row.selection && <g fill="#19c3ef" stroke="#19c3ef" strokeWidth={L.fs*.035}>
          <path d={`M${bx} ${y} V${y+height} M${bx+wide} ${y} V${y+height}`}/>
          <circle cx={bx} cy={y-L.fs*.12} r={L.fs*.09}/><circle cx={bx+wide} cy={y+height+L.fs*.12} r={L.fs*.09}/>
        </g>}
      </g>;
    })}
    {roof && <path d={`M${L.cx+L.blockW*.12} ${L.top+L.fs*.68} l${L.blockW*.18} ${-L.fs*.77} l${L.blockW*.18} ${L.fs*.77}`}
      fill="none" stroke="#bc8550" strokeWidth={L.fs*.13} strokeLinejoin="round"/>}
  </Xf>;
};

export const studioReference: StyleDef = {
  Page,
  layout: () => ({maxLines:4, gap:.9}),
  spec: (page, st) => page.words.map(word => {
    const row = rowOf(st.reference!.rows, word.line);
    return {font:row.font, size:row.scale, dy:row.y, text:row.case === 'upper' && !st.studio?.lineTypography?.[word.line ?? 0]?.caseMode ? word.text.toUpperCase() : word.text};
  }),
};
