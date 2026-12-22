import {recolorTemplatePaint} from '../../../shared/template-colors.mjs';
import React, {useContext, useId} from 'react';
import {captionBox, boxFill} from '../engine/caption-box';
import {captionBoxOpacity, WordClockContext} from '../engine/cue-motion';
import {Word, Xf, easeOut, f30, inkBounds, styleShadow} from '../engine';
import type {PageProps, ReferenceRow, StyleDef} from '../engine';
import {CurvedWord,HookFrame,Stops,ThreeCards} from './hook-decoration';

const rowOf = (rows: ReferenceRow[], line = 0) => rows[Math.min(line, rows.length - 1)];

const Page: React.FC<PageProps> = ({st, f, page, L, since, left, ws, layer}) => {
  const id = useId().replace(/[^a-z\d-]/gi, '');
  const clock = useContext(WordClockContext);
  if (!st.reference) return null;
  const {rows, frame, hook, hookFrame, cards, list, roof} = st.reference;
  const enter = page.transitions && page.transitions.in !== 'default' ? 1 : easeOut((since + 1) / f30(8, f.fps));
  const leave = page.transitions ? 1 : easeOut(left / f30(5, f.fps));
  return <Xf opacity={Math.min(enter, leave)} dy={(1 - enter) * L.fs * .24} filter={styleShadow(st, f)}>
    {frame && <rect data-caption-box="" {...captionBox(st,L.left-L.fs*.48,L.top-L.fs*.45,L.blockW+L.fs*.96,L.blockH+L.fs*.95)}
      opacity={captionBoxOpacity(clock,0)} fill={boxFill(st,'#15151ad0')} stroke={st.studio?.boxBorder ?? '#b3d35c'} strokeWidth={L.fs * .035} rx={L.fs * .08}/>}
    {hookFrame && <g opacity={captionBoxOpacity(clock,0)}><HookFrame mode={hookFrame} layout={L} id={id+'-frame'} st={st}/></g>}
    {cards ? <ThreeCards layout={L} frame={f} id={id+'-cards'} st={st}/> : L.lines.map((line, i) => {
      const row = rowOf(rows, page.words[line.idx[0]].line);
      if (layer === 'behind' ? !row.behind : layer === 'front' && row.behind) return null;
      const first = L.words[line.idx[0]];
      const stretch = Math.min(row.stretch ?? 1, f.W*.94/Math.max(line.w,1));
      const limit = Math.max(0,(f.W*.94-line.w*stretch)/2);
      const x = hook ? Math.max(-limit,Math.min(limit,(row.x ?? 0) * Math.max(L.fs*4,L.blockW-line.w))) : L.fs * (row.x ?? 0) * 5;
      const bounds = st.reference!.regional || st.reference!.measureRows ? line.idx.map(index => {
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
      const plate = captionBox(st,bx,y,wide,height);
      const plateOpacity = captionBoxOpacity(clock,line.idx[0]);
      const color = row.gradient ? `url(#${gradient})` : row.color ?? st.color;
      const reveal = row.reveal ? Math.min(1,Math.max(0,(since+f30(2,f.fps))/f30(14,f.fps))) : 1;
      const sheen = (since % f30(46, f.fps)) / f30(30, f.fps);
      const gleamX = line.left + (sheen * 1.44 - .24) * line.w;
      const gleamWidth = Math.max(1, first.fs * .32);
      const anchor = row.anchorY==null ? 0 : f.H*row.anchorY/100-cy;
      const transform = (x || anchor || stretch !== 1 || row.angle || row.shear) ? `translate(${x} ${anchor}) translate(${cx} ${cy}) rotate(${row.angle ?? 0}) skewX(${row.shear ?? 0}) scale(${stretch} 1) translate(${-cx} ${-cy})` : undefined;
      const depth = Math.max(1, first.fs * (row.depthScale ?? .092));
      const depthSteps = row.depthScale ? [1,.85,.7,.55,.4,.25,.1] : [1,.66,.33];
      const fringeOffset = first.fs * (.026 + .11 * (1 - enter));
      const paintFor=(index:number)=>page.words[index].color?recolorTemplatePaint(row,page.words[index].color!):null;
      const wordGlow=st.name==='lime-signature' && row.glow && line.idx.some(index => page.words[index].color);
      const glowFilter=(glow?:string)=>glow && row.glowOpacity !== 0 ? `drop-shadow(0 ${L.fs * (row.glowDistance ?? 0) / 100}px ${L.fs * (row.glowRange ?? 28) / 100}px ${row.glowOpacity === undefined ? glow : `color-mix(in srgb, ${glow} ${row.glowOpacity}%, transparent)`})`
        : row.hardShadow ? `drop-shadow(${L.fs*.10}px ${L.fs*.10}px 0 #251703)` : undefined;
      const fillFor=(index:number)=>{const custom=paintFor(index);return custom?.gradient?`url(#${gradient}-word-${index})`:custom?.color??color};
      return <g key={i} transform={transform}>
        {line.idx.map(index=>{
          const custom=paintFor(index);
          return custom?.gradient ? <defs key={index}><linearGradient id={gradient+'-word-'+index} gradientUnits="userSpaceOnUse" x1={line.left} y1={y}
            x2={row.gradientAcross?line.left+line.w:line.left} y2={row.gradientAcross?y:y+height}>
            <Stops colors={custom.gradient}/>
          </linearGradient></defs> : null;
        })}
        {row.gradient && <defs><linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1={line.left} y1={y}
          x2={row.gradientAcross ? line.left+line.w : line.left} y2={row.gradientAcross ? y : y+height}>
          <Stops colors={row.gradient}/>
        </linearGradient></defs>}
        {row.plateGradient && <defs><linearGradient id={gradient+'-box'} x1="0" x2="1" y1="0" y2="0"><Stops colors={row.plateGradient}/></linearGradient></defs>}
        {(row.plate || row.plateGradient || list) && <rect data-caption-box="" {...plate} width={plate.width * reveal} opacity={plateOpacity}
          rx={L.fs * (row.radius ?? (list ? .21 : .02))} stroke={st.studio?.boxBorder ?? (list ? '#414046' : undefined)} strokeWidth={L.fs*.026}
          fill={row.plateGradient ? `url(#${gradient}-box)` : row.plate ?? boxFill(st,'#131017a0')}/>}
        {row.plateSheen && <>
          <defs><linearGradient id={gradient+'-foil'} gradientUnits="userSpaceOnUse"
            x1={gleamX-gleamWidth} x2={gleamX+gleamWidth} y1={y+height} y2={y}>
            <stop offset="0" stopColor="#fff" stopOpacity="0"/><stop offset=".5" stopColor="#fff" stopOpacity=".77"/>
            <stop offset="1" stopColor="#fff" stopOpacity="0"/>
          </linearGradient></defs>
          <rect {...plate} width={plate.width * reveal} opacity={plateOpacity} rx={L.fs * (row.radius ?? .02)}
            fill={`url(#${gradient}-foil)`}/>
        </>}
        {row.ornament === 'orbit' && <g fill="none" stroke="#fff7f6" strokeWidth={Math.max(1,first.fs*.023)}>
          {[-15, -3, 13].map(angle => <ellipse key={angle} cx={cx} cy={cy}
            rx={wide*.57} ry={height*.64} transform={`rotate(${angle} ${cx} ${cy})`}/>)}
        </g>}
        {row.ghost && <text x={cx} y={first.baseline-L.fs*.14} textAnchor="middle" fontFamily={`"${row.font.family}"`}
          fontWeight={row.font.weight} fontSize={Math.min(wide/row.ghost.length*1.62,L.fs*2.25)}
          fill="none" stroke="#50b318" strokeWidth={L.fs*.035} opacity={.67}>{row.ghost}</text>}
        {reveal < 1 && <defs><clipPath id={gradient+'-wipe'}><rect x={bx} y={y-L.fs*.25} width={wide*reveal} height={height+L.fs*.5}/></clipPath></defs>}
        <g clipPath={reveal < 1 ? `url(#${gradient}-wipe)` : undefined}>
        {row.depth && depthSteps.map(step => <g key={step}>
          {line.idx.map(index => <Word key={index} box={L.words[index]} dx={depth*step} dy={depth*step} preservePaint fill={paintFor(index)?.depth??row.depth!}/>)}
        </g>)}
        {row.fringe && row.fringe.map((fringe, i) => <g key={fringe}
          style={{filter:`drop-shadow(${(i ? 1 : -1)*fringeOffset}px 0 ${first.fs*.075}px ${fringe})`}} opacity={.78}>
          {line.idx.map(index => <Word key={index} box={L.words[index]} dx={(i ? 1 : -1)*fringeOffset}
            dy={(i ? -1 : 1)*first.fs*.03} preservePaint fill={fringe}/>)}
        </g>)}
        {row.echo && <g opacity={.68}>{line.idx.map(index => <Word key={index} box={L.words[index]} dx={L.fs*.07} dy={L.fs*.088} preservePaint fill={paintFor(index)?.echo??row.echo!}/>)}</g>}
        <g style={{filter: wordGlow ? undefined : glowFilter(row.glow),
          stroke:row.stroke,strokeWidth:row.strokeWidth ? L.fs*row.strokeWidth : undefined,paintOrder:row.stroke ? 'stroke fill' : undefined}}>
          {line.idx.map((index,j) => {
            const box = L.words[index];
            if (row.curve && line.idx.length === 1 && /^[\p{Script=Latin}\p{Punctuation}]+$/u.test(box.text)) {
              return <CurvedWord key={index} box={box} id={gradient+'-curve'} fill={fillFor(index)} preservePaint/>;
            }
            const gap = row.justify && line.idx.length > 1 ? (L.blockW-line.w)/(line.idx.length-1) : 0;
            const dx = gap*(j-(line.idx.length-1)/2);
            const word = <Word key={index} box={box} dx={dx}
              opacity={st.reference!.karaoke ? (ws[index].state === 'upcoming' ? .46 : 1)
                : st.reference!.build && !page.transitions?.word && (page.transitions?.in ?? 'default') === 'default'
                  ? (ws[index].state === 'upcoming' ? .12 : 1) : 1}
              fill={fillFor(index)} preservePaint/>;
            return wordGlow ? <g key={index} style={{filter:glowFilter(paintFor(index)?.glow ?? row.glow)}}>{word}</g> : word;
          })}
        </g>
        {row.distressed && <>
          <defs>
            <mask id={gradient+'-surface'} x={bx} y={y-first.fs*.2} width={wide} height={height+first.fs*.4} maskUnits="userSpaceOnUse" style={{maskType:'alpha'}}>
              {line.idx.map(index => <Word key={index} box={L.words[index]} preservePaint fill="#fff"/>)}
            </mask>
            <pattern id={gradient+'-wear'} width={first.fs*.78} height={first.fs*.67} patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
              <path d="M.04 .31L.22 .25 .28 .33 .39 .31 M.48 .04L.52 .11 .49 .18 M.3 .61L.41 .57 .53 .63 .64 .56 M.69 .22L.71 .31" transform={`scale(${first.fs})`} fill="none" stroke="#1e1b20" strokeOpacity=".45" strokeWidth=".005"/>
              <circle cx={first.fs*.64} cy={first.fs*.43} r={first.fs*.009} fill="#201c20" opacity=".52"/>
            </pattern>
          </defs>
          <rect x={bx} y={y-first.fs*.2} width={wide} height={height+first.fs*.4} mask={`url(#${gradient}-surface)`} fill={`url(#${gradient}-wear)`}/>
        </>}
        {row.ornament === 'sparkle' && <g transform={`translate(${cx + line.w * .11} ${y + height * .85}) scale(${first.fs / 40})`}
          fill="#fff17b" stroke="#ffbb27" strokeWidth="1.2">
          <path d="M0-18 Q2-3 15 0 Q2 3 0 18 Q-2 3-15 0 Q-2-3 0-18Z"/>
          <path d="M-18 4 Q-17 10-11 11 Q-17 12-18 18 Q-19 12-25 11 Q-19 10-18 4Z"/>
        </g>}
        {row.sheen && sheen <= 1 && <>
          <defs>
            <mask id={gradient+'-letters'} x={bx} y={y-first.fs*.28} width={wide} height={height+first.fs*.56} maskUnits="userSpaceOnUse" style={{maskType:'alpha'}}>
              {line.idx.map(index => <Word key={index} box={L.words[index]} preservePaint fill="#fff"/>)}
            </mask>
            <linearGradient id={gradient+'-gleam'} x1={gleamX-gleamWidth} x2={gleamX+gleamWidth} y1={y+height} y2={y} gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#fff" stopOpacity="0"/><stop offset=".5" stopColor="#fff" stopOpacity=".65"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
            </linearGradient>
          </defs>
          <rect x={bx} y={y-first.fs*.28} width={wide} height={height+first.fs*.56} mask={`url(#${gradient}-letters)`} fill={`url(#${gradient}-gleam)`}/>
        </>}
        </g>
        {row.strike && <path d={`M${line.left-pad/2} ${cy} H${line.left+line.w+pad/2}`} stroke={row.strike} strokeWidth={Math.max(1,L.fs*.06)}/>}
        {list && <path d={`M${bx+wide*.29} ${y+height-L.fs*.055} h${wide*.42}`} stroke="#fff126" strokeWidth={L.fs*.042}
          style={{filter:`drop-shadow(0 0 ${L.fs*.13}px #f5c629)`}}/>}
        {row.reveal && (row.plate || row.plateGradient) && <path opacity={plateOpacity} d={`M${plate.x+plate.width*reveal} ${plate.y-L.fs*.13} v${plate.height+L.fs*.26}`} stroke={st.studio?.boxBorder ?? '#fff9e9'} strokeWidth={L.fs*.038}/>}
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
  layout: st => ({maxLines:4, gap:st.reference?.measureRows ? 1.15 : .9}),
  spec: (page, st) => page.words.map(word => {
    const row = rowOf(st.reference!.rows, word.line);
    return {font:row.font, size:row.scale, dy:row.y, text:row.case === 'upper' && !st.studio?.lineTypography?.[word.line ?? 0]?.caseMode ? word.text.toUpperCase() : word.text};
  }),
};
