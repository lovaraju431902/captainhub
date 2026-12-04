import React, { useEffect, useRef, useState } from 'react'
import { makeCue } from '../shared/captions.mjs'
import { captionRenderFps } from '../shared/caption-settle.mjs'
import { catalog, compositionFor, usesForeground } from '../shared/styles.mjs'
import { mountAnimatedPreview } from '../web/animated-preview'

const previewVideo = { width: 400, height: 560, fps: captionRenderFps, durationMs: 2000 }

export default function TemplatePreview({ preset, photo, sample }: {preset: typeof catalog[number]; photo: number; sample: string}) {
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
    const begin = async () => {
      let layered = depth
      if (layered) {
        const portrait = new Image()
        portrait.src = '/landing-creators-foreground.webp'
        layered = await portrait.decode().then(() => true, () => false)
      }
      if (dead || !front.current) return
      const composition = compositionFor([{ ...cue, x:50, y:layered ? 63 : 75, positionOverride:true }], preset.style, previewVideo)
      const nodes = layered && behind.current
        ? [[behind.current, 'behind'], [front.current, 'front']] as const
        : [[front.current, 'all']] as const
      const inputs = nodes.map(([, layer]) => ({ ...composition, layer }))
      let loaded = 0
      let start = 0
      const draw = (now: number) => {
        if (dead) return
        const time = (Math.floor((now - start)*.015) / .015) % previewVideo.durationMs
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
      players.forEach((player, index) => player.update(inputs[index], 0))
    }
    void begin()
    return stop
  }, [depth, preset, sample])

  return <div className="look-animation" data-ready={ready}>
    {depth && <><div className="look-motion-behind" ref={behind}/><div className={`look-foreground photo-${photo}`}/></>}
    <div className="look-motion-front" ref={front}/>
  </div>
}
