import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {videoLook} from '../../shared/video-effects.mjs';

export type VideoEffectClip = { id: string; type: string; start: number; end: number };
export const VideoEffects: React.FC<{clips: VideoEffectClip[]; mask: boolean; sourceFps: number; ranges: [number, number][]}> =
({clips, mask, sourceFps, ranges}) => {
  let frame = useCurrentFrame();
  for (const [start, end] of ranges) {
    if (frame < end - start) { frame += start; break; }
    frame -= end - start;
  }
  const {width,height,fps} = useVideoConfig();
  const look = videoLook(clips,frame*1000/fps,width,height,mask);
  const picture = Math.floor(frame * sourceFps / fps);
  const file = 'effects-frames/' + String(picture).padStart(6, '0') + (mask ? '.png' : '.jpg');
  return <AbsoluteFill style={{background:look.background}}>
    <div style={{position:'absolute',overflow:'hidden',...look.viewport}}>
      <Img key={picture} src={staticFile(file)} style={{
        width:'100%',height:'100%',objectFit:'cover',...look.media,
      }}/>
    </div>
    {!mask && look.opacity > 0 && <AbsoluteFill style={{background:look.overlay,opacity:look.opacity}}/>}
    {!mask && look.grain && look.grain.opacity > 0 && <AbsoluteFill style={{
      ...look.grain, backgroundImage:`url("${staticFile('film-grain.png')}")`, mixBlendMode:'soft-light',
    }}/>}
    {!mask && look.bars > 0 && ['top','bottom'].map(edge =>
      <div key={edge} style={{position:'absolute',left:0,right:0,[edge]:0,height:look.bars*100+'%',background:'#080609'}}/>)}
  </AbsoluteFill>;
};
