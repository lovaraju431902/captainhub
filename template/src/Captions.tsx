import React, {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {CaptionLayer, CaptionLayerProps} from './CaptionLayer';
import {loadFonts} from './engine';

export const Captions: React.FC<Pick<CaptionLayerProps, 'captions' | 'style' | 'layer'>> = props => {
  const {width, height, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('subtle: loading fonts', {timeoutInMilliseconds: 60000}));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const text = [...props.captions.pages.flatMap(p => p.words.map(w => w.text)), ...(props.captions.big ?? []).map(w => w.text)].join(' ');
    loadFonts(props.style, text).then(() => {
      setReady(true);
      continueRender(handle);
    }).catch(error => cancelRender(error));
  }, [handle, props.captions, props.style]);
  return ready ? <CaptionLayer {...props} frame={frame} width={width} height={height} fps={fps} /> : null;
};

