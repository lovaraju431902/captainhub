import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {chromaFilters, collageTiles, effectFilter, videoLook} from '../../shared/video-effects.mjs';
import {textBackgroundArtwork} from '../../shared/overlay-styles.mjs';
import {originalFrame} from '../../shared/render-ranges.mjs';
import {referenceGradeFilter} from '../../shared/reference-grades.mjs';

export type VideoEffectClip = { id: string; type: string; start: number; end: number; backgroundColor?:string; radius?:number; vignetteColor?:string; x?:number; y?:number; enter?:string; exit?:string };
export const VideoEffects: React.FC<{clips: VideoEffectClip[]; mask: boolean; sourceFps: number; ranges: [number, number][]; insert?: {fit: 'cover'|'contain'|'stretch';background?:string}}> =
({clips, mask, sourceFps, ranges, insert}) => {
  const frame = originalFrame(useCurrentFrame(), ranges);
  const {width,height,fps} = useVideoConfig();
  const look = videoLook(clips,frame*1000/fps,width,height,mask);
  const picture = Math.floor(frame * sourceFps / fps);
  const file = 'effects-frames/' + String(picture).padStart(6, '0') + (mask ? '.png' : '.jpg');
  const image = staticFile(file);
  const decor = look.decor;
  const treatment = <>
    {!mask && look.bottom > 0 && <AbsoluteFill style={{background:`linear-gradient(transparent 36%,${look.bottomColor} 92%)`,opacity:look.bottom}}/>}
    {!mask && look.opacity > 0 && <AbsoluteFill style={{background:look.overlay,opacity:look.opacity}}/>}
    {!mask && look.grain && look.grain.opacity > 0 && <AbsoluteFill style={{
      ...look.grain, backgroundImage:`url("${staticFile('film-grain.png')}")`, mixBlendMode:'soft-light',
    }}/>}
    {!mask && look.bars > 0 && ['top','bottom'].map(edge =>
      <div key={edge} style={{position:'absolute',left:0,right:0,[edge]:0,height:look.bars*100+'%',background:'#080609'}}/>)}
  </>;
  const floating = insert && !insert.background;
  return <AbsoluteFill style={{background:insert && insert.background!=='layout' ? insert.background ?? 'transparent' : look.background}}>
    {(look.chroma || look.referenceGrade) && <svg width="0" height="0" style={{position:'absolute'}} dangerouslySetInnerHTML={{__html:
      (look.chroma ? chromaFilters('render-chroma') : '')+referenceGradeFilter('render-reference-grade',look.referenceGrade,look.gradeAmount)}}/>}
    <div style={{position:'absolute',overflow:'hidden',...look.viewport}}>
      <Img key={picture} src={image} style={{
        width:'100%',height:'100%',objectFit:look.layout || !insert ? 'cover' : insert.fit==='stretch' ? 'fill' : insert.fit,...look.media,filter:effectFilter(look,'render-chroma','render-reference-grade'),
      }}/>
      {floating && treatment}
    </div>
    {!floating && treatment}
    {decor?.kind === 'quote' && <div style={{position:'absolute',left:'8%',top:'14%',width:'12%',height:'1%',background:'#e7d995',borderRadius:10,boxShadow:'0 0 8px #f5ef9b7d',opacity:decor.opacity}}/>}
    {decor?.kind === 'torn' && <svg viewBox="0 0 120 28" preserveAspectRatio="none"
      style={{position:'absolute',left:0,top:'42%',width:'100%',height:'16%',opacity:decor.opacity}}
      dangerouslySetInnerHTML={{__html:textBackgroundArtwork('red-tear','effect-render',0,3,120,22)}}/>}
    {decor?.kind === 'collage' && <svg viewBox="0 0 288 212" preserveAspectRatio="none"
      style={{position:'absolute',left:0,top:'57%',width:'100%',height:'43%',background:'#07070b',opacity:decor.opacity}}>
      {collageTiles.map(([x,y,w,h,ax,ay,zoom]) => {
        const scale = Math.max(w/width,h/height) * zoom;
        const sw = w/scale, sh = h/scale;
        return <svg key={x+':'+y} x={x} y={y} width={w} height={h} viewBox={[(width-sw)*ax,(height-sh)*ay,sw,sh].join(' ')}>
          <image href={image} width={width} height={height}/>
        </svg>;
      })}
    </svg>}
  </AbsoluteFill>;
};
