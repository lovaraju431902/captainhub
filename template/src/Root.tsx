import React from 'react';
import {Composition} from 'remotion';
import {Captions} from './Captions';
import {VideoEffects} from './VideoEffects';
import type {CaptionsFile, Style} from './engine';

const emptyCaptions: CaptionsFile = {
  version: 1,
  video: {width: 720, height: 1280, fps: 30, durationMs: 1000},
  style: 'glide',
  pages: [],
};

const fromVideo = ({props}: {props: any}) => {
  const v = (props.captions as CaptionsFile).video;
  return {
    width: Math.round(v.width),
    height: Math.round(v.height),
    fps: v.fps,
    durationInFrames: Math.max(1, Math.ceil((v.durationMs * v.fps) / 1000 - 1e-6)),
  };
};
const fromRanges = ({props}: {props: any}) => {
  const metadata = fromVideo({props});
  const frames = (props.ranges as [number, number][]).reduce((sum, [start,end]) => sum+end-start, 0);
  return frames ? {...metadata, durationInFrames:frames} : metadata;
};
export const Root: React.FC = () => (<>
  <Composition
    id="Captions"
    component={Captions as React.FC<any>}
    width={720}
    height={1280}
    fps={30}
    durationInFrames={30}
    defaultProps={{captions: emptyCaptions, style: {} as Style, layer: 'all',ranges:[]}}
    calculateMetadata={fromRanges}
  />
  <Composition id="VideoEffects" component={VideoEffects as React.FC<any>} width={720} height={1280} fps={30}
    durationInFrames={30} defaultProps={{captions:emptyCaptions,clips:[],mask:false,sourceFps:30,ranges:[]}} calculateMetadata={fromRanges}/>
</>);
