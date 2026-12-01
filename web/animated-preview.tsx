import React, {useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import { CaptionLayer, CaptionLayerProps } from '../template/src/CaptionLayer';
import { loadFonts } from '../template/src/engine/fonts';

const fonts = import.meta.glob('../fonts/*.ttf', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const fontUrl = (file: string) => fonts['../fonts/' + file];
export const loadRegionalPreviewFonts = (text: string) => loadFonts({} as CaptionLayerProps['style'], text, fontUrl);

type Animation = Omit<CaptionLayerProps, 'width' | 'height' | 'fps' | 'frame'>;

function CommittedCaption({animation, frame, onReady}: {animation: Animation; frame: number; onReady?: (animation: Animation) => void}) {
  useLayoutEffect(() => onReady?.(animation), [animation, onReady]);
  const {width, height, fps} = animation.captions.video;
  return <CaptionLayer {...animation} width={width} height={height} fps={fps} frame={frame} />;
}

export function mountAnimatedPreview(element: HTMLElement | ShadowRoot, onError: (error: Error) => void, onReady?: (animation: Animation) => void) {
  const root = createRoot(element, {onUncaughtError: error => onError(error instanceof Error ? error : new Error(String(error)))});
  let props: Animation | null = null;
  let loaded = false;
  let frame = -1;
  let lastFrame = -1;
  const paint = () => {
    if (!props || !loaded || lastFrame === frame) return;
    lastFrame = frame;
    root.render(<CommittedCaption animation={props} frame={frame} onReady={onReady} />);
  };
  return {
    destroy() { props = null; root.unmount(); },
    update(next: typeof props, ms: number) {
      if (next !== props) {
        props = next;
        loaded = false;
        lastFrame = -1;
        if (!next) { root.render(null); return; }
        const text = next.captions.pages.flatMap(page => page.words.map(word => word.text)).join(' ');
        loadFonts(next.style, text, fontUrl).then(() => {
          if (props !== next) return;
          loaded = true;
          paint();
        }).catch(error => { if (props === next) onError(error); });
      }
      if (next) frame = Math.floor(ms * next.captions.video.fps / 1000 + 1e-6);
      paint();
    },
  };
}

