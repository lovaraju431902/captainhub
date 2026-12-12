import React, {useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import { CaptionLayer, CaptionLayerProps } from '../template/src/CaptionLayer';
import { loadCaptionFonts, loadFonts } from '../template/src/engine/fonts';

const fontUrl = (file: string) => '/builtin-fonts/' + encodeURIComponent(file);
export const loadRegionalPreviewFonts = (text: string) => loadFonts({} as CaptionLayerProps['style'], text, fontUrl);
export const loadFontPickerFaces = (faces: ReturnType<typeof import('../shared/fonts.mjs').fontChoice>[]) =>
  loadFonts({faces} as unknown as CaptionLayerProps['style'], '', fontUrl);

type Animation = Omit<CaptionLayerProps, 'width' | 'height' | 'fps' | 'frame' | 'motionFrame' | 'reducedMotion'>;

function CommittedCaption({animation, motionFrame, reducedMotion, onReady, onFrame}: {animation: Animation; motionFrame: number; reducedMotion: boolean; onReady?: (animation: Animation) => void; onFrame?: () => void}) {
  useLayoutEffect(() => onReady?.(animation), [animation, onReady]);
  useLayoutEffect(() => onFrame?.(), [animation, motionFrame, onFrame]);
  const {width, height, fps} = animation.captions.video;
  return <CaptionLayer {...animation} width={width} height={height} fps={fps} frame={Math.floor(motionFrame)} motionFrame={motionFrame} reducedMotion={reducedMotion} />;
}

export function mountAnimatedPreview(element: HTMLElement | ShadowRoot, onError: (error: Error) => void, onReady?: (animation: Animation) => void, onFrame?: () => void) {
  const root = createRoot(element, {onUncaughtError: error => onError(error instanceof Error ? error : new Error(String(error)))});
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let props: Animation | null = null;
  let loaded = false;
  let frame = -1;
  let lastFrame = -1;
  const paint = () => {
    if (!props || !loaded || lastFrame === frame) return;
    lastFrame = frame;
    root.render(<CommittedCaption animation={props} motionFrame={frame} reducedMotion={motionPreference.matches} onReady={onReady} onFrame={onFrame} />);
  };
  return {
    destroy() { props = null; root.unmount(); },
    update(next: typeof props, ms: number) {
      if (next !== props) {
        props = next;
        loaded = false;
        lastFrame = -1;
        if (!next) { root.render(null); return; }
        loadCaptionFonts(next.style, next.captions, fontUrl).then(() => {
          if (props !== next) return;
          loaded = true;
          paint();
        }).catch(error => { if (props === next) onError(error); });
      }
      if (next) frame = Math.floor(ms * .12 + 1e-6) * next.captions.video.fps / 120;
      paint();
    },
  };
}

