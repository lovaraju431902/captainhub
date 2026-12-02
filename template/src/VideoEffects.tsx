import React from 'react';
import {AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {videoLook} from '../../shared/video-effects.mjs';

export type VideoEffectClip = { id: string; type: string; start: number; end: number };
export const VideoEffects: React.FC<{clips: VideoEffectClip[]; mask: boolean}> = ({clips, mask}) => {
  const frame = useCurrentFrame();
  const {width,height,fps} = useVideoConfig();
  const look = videoLook(clips,frame*1000/fps,width,height,mask);
  return <AbsoluteFill style={{background:look.background}}>
    <div style={{position:'absolute',overflow:'hidden',...look.viewport}}>
      <OffthreadVideo muted src={staticFile('effects-source.mp4')} style={{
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
