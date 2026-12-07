import React, {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {CaptionLayer, CaptionLayerProps} from './CaptionLayer';
import {loadCaptionFonts} from './engine/fonts';
import {originalFrame} from '../../shared/render-ranges.mjs';

export const Captions: React.FC<Pick<CaptionLayerProps, 'captions' | 'style' | 'layer'> & {ranges:[number,number][]}> = props => {
  const {width, height, fps} = useVideoConfig();
  const frame = originalFrame(useCurrentFrame(), props.ranges);
  const [handle] = useState(() => delayRender('CaptainHub: loading fonts', {timeoutInMilliseconds: 60000}));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadCaptionFonts(props.style, props.captions).then(() => {
      setReady(true);
      continueRender(handle);
    }).catch(error => cancelRender(error));
  }, [handle, props.captions, props.style]);
  return ready ? <CaptionLayer {...props} frame={frame} width={width} height={height} fps={fps} /> : null;
};

