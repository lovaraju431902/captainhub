import React, { useEffect, useRef, useState } from 'react'
import { makeCue } from '../shared/captions.mjs'
import { captionRenderFps } from '../shared/caption-settle.mjs'
import { catalog, compositionFor, usesForeground } from '../shared/styles.mjs'
import { mountAnimatedPreview } from '../web/animated-preview'
import { demoCaptionTime, demoDuration } from '../web/demo-footage.mjs'

const previewVideo = { width: 288, height: 512, fps: captionRenderFps, durationMs: demoDuration }

export default function TemplatePreview({ preset, sample }: {preset: typeof catalog[number]; sample: string}) {
  const front = useRef<HTMLDivElement>(null)
  const behind = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const depth = usesForeground(preset.style)

  useEffect(() => {
    const cue = makeCue(sample, 0, previewVideo.durationMs)
    const lastWord = cue.words.findLast(word => word.text !== '\n')
    if (lastWord) lastWord.marked = true
    let dead = false
    let raf = 0
    const players: ReturnType<typeof mountAnimatedPreview>[] = []
    const stop = () => {
      if (dead) return
      dead = true
      cancelAnimationFrame(raf)
      queueMicrotask(() => players.forEach(player => player.destroy()))
    }
    const begin = () => {
      if (dead || !front.current) return
      const composition = compositionFor([{ ...cue, x:50, y:preset.demo!==undefined || depth ? 50 : 75, positionOverride:true }], preset.style, previewVideo)
      const nodes = depth && behind.current
        ? [[behind.current, 'behind'], [front.current, 'front']] as const
        : [[front.current, 'all']] as const
      const inputs = nodes.map(([, layer]) => ({ ...composition, layer }))
      let loaded = 0
      let start = 0
      const draw = (now: number) => {
        if (dead) return
        const time = demoCaptionTime(Math.floor((now-start)*.015)/.015)
        players.forEach((player, index) => player.update(inputs[index], time))
        raf = requestAnimationFrame(draw)
      }
      for (const [element] of nodes) {
        const shadow = element.shadowRoot || element.attachShadow({ mode:'open' })
        players.push(mountAnimatedPreview(shadow, () => { setReady(false); stop() }, () => {
          if (dead || ++loaded !== nodes.length) return
          setReady(true)
          start = performance.now()
          raf = requestAnimationFrame(draw)
        }))
      }
      players.forEach((player, index) => player.update(inputs[index], demoCaptionTime(0)))
    }
    begin()
    return stop
  }, [depth, preset, sample])

  return <div className="look-animation" data-ready={ready}>
    {depth && <div className="demo-layer demo-behind demo-animation" ref={behind}/>}
    <div className="demo-layer demo-front demo-animation" ref={front}/>
  </div>
}
