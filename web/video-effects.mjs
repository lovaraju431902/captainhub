import { layouts, layoutIds, videoEffects, videoLook } from '../shared/video-effects.mjs'

const labels = new Map([...layouts, ...videoEffects])
const bound = (n,min,max) => Math.max(min,Math.min(max,n))
export function setupVideoEffects({ project, time, duration, seek, change, repaint, openPanel, locked }) {
  const panel = document.getElementById('inspector-content')
  const timeline = document.getElementById('timeline-effects')
  const frame = document.getElementById('frame')
  const video = document.getElementById('video')
  const source = document.getElementById('video-viewport')
  const foreground = document.getElementById('foreground-viewport')
  const subject = document.getElementById('foreground-video')
  const treatment = document.getElementById('video-treatment')
  const tint = treatment.querySelector('.effect-tint')
  const grain = treatment.querySelector('.effect-grain')
  let selectedId
  let drag
  let painted = false
  const entries = () => project()?.document.videoEffects || []
  const selected = () => entries().find(item => item.id === selectedId)
  const place = (node, clip) => {
    node.style.left = clip.start / duration() * 100 + '%'
    node.style.width = (clip.end - clip.start) / duration() * 100 + '%'
  }
  function renderLane() {
    timeline.replaceChildren(...entries().map(clip => {
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'effect-clip' + (layoutIds.has(clip.type) ? ' layout-clip' : '')
      node.dataset.effectClip = clip.id
      node.textContent = labels.get(clip.type)
      node.toggleAttribute('data-active', clip.id === selectedId)
      node.title = labels.get(clip.type) + ' · ' + (clip.start/1000).toFixed(2) + '–' + (clip.end/1000).toFixed(2) + 's'
      for (const side of ['start','end']) {
        const handle = document.createElement('span')
        handle.dataset.trim = side
        handle.className = 'effect-handle ' + side
        handle.setAttribute('aria-hidden','true')
        node.append(handle)
      }
      place(node,clip)
      return node
    }))
  }
  function renderPanel() {
    const cards = (items, offset = 0) => items.map(([id,label], index) => {
      const look = videoLook([{type:id,start:0,end:1000}],500,68,96)
      const box = look.viewport
      return '<button type="button" class="video-effect-card" data-add-effect="' + id + '"><span class="effect-art" style="background:' + look.background + '">' +
        '<span class="effect-card-frame" style="left:' + box.left + ';top:' + box.top + ';width:' + box.width + ';height:' + box.height + ';border-radius:' + box.borderRadius + ';box-shadow:' + box.boxShadow + ';transform:' + box.transform + '">' +
        '<img src="/editor-portraits/' + ((index + offset) % 6) + '.webp" alt="" loading="lazy" style="transform:' + look.media.transform + ';filter:' + look.media.filter + ';object-position:' + look.media.objectPosition + '"></span>' +
        (look.overlay ? '<span class="effect-art-tint" style="background:' + look.overlay + ';opacity:' + look.opacity + '"></span>' : '') +
        (look.grain ? '<span class="effect-grain" style="opacity:' + look.grain.opacity + ';background-size:' + look.grain.backgroundSize + '"></span>' : '') +
        (look.bars ? '<span class="effect-art-bars" style="--bar:' + look.bars * 100 + '%"></span>' : '') + '</span><span>' + label + '</span></button>'
    }).join('')
    const item = selected()
    panel.innerHTML = '<div class="video-effects-panel"><h3>Layouts</h3><p>Add a five-second layout at the playhead.</p><div class="video-effect-grid">' + cards(layouts) +
      '</div><h3>Video effects</h3><p>Add at the playhead. Drag clips to move them or drag an edge to trim.</p><div class="video-effect-grid">' + cards(videoEffects, 2) +
      '</div>' + (item ? '<div class="selected-effect"><strong>' + labels.get(item.type) + '</strong><label>Start (s)<input min="0" step=".01" type="number" data-effect-time="start" value="' +
      item.start / 1000 + '"></label><label>End (s)<input min="0.1" step=".01" type="number" data-effect-time="end" value="' + item.end / 1000 +
      '"></label><button type="button" class="button secondary" data-remove-effect>Remove</button></div>' : '') + '</div>'
  }
  function commit() { change(); renderLane(); renderPanel(); repaint() }
  panel.addEventListener('click', event => {
    if (locked()) return
    const add = event.target.closest('[data-add-effect]')
    if (add && project()?.hasMedia && entries().length < 80) {
      const type = add.dataset.addEffect
      const endOfVideo = project().durationMs || duration()
      if (endOfVideo < 100) return
      const start = Math.min(time(), Math.max(0,endOfVideo - 100))
      const end = Math.min(endOfVideo,start + (layoutIds.has(type) ? 5000 : 1500))
      const clip = {id:crypto.randomUUID(),type,start,end}
      selectedId = clip.id
      project().document.videoEffects = [...entries(),clip]
      if (video.paused && layoutIds.has(type)) seek(Math.round(start + Math.min(450, (end - start) / 2)))
      commit()
    }
    if (event.target.closest('[data-remove-effect]') && selected()) {
      project().document.videoEffects = entries().filter(clip => clip.id !== selectedId)
      selectedId = undefined
      commit()
    }
  })
  panel.addEventListener('input', event => {
    const property = event.target.dataset.effectTime
    const clip = selected()
    if (!property || !clip || locked()) return
    const ms = Math.round(event.target.valueAsNumber * 1000)
    if (!Number.isFinite(ms)) return
    if (property === 'start') clip.start = bound(ms,0,clip.end-100)
    else clip.end = bound(ms,clip.start+100,project().durationMs || duration())
    change()
    renderLane()
    repaint()
  })
  panel.addEventListener('change', event => {
    const property = event.target.dataset.effectTime
    const clip = selected()
    if (property && clip) event.target.value = clip[property] / 1000
  })
  timeline.addEventListener('pointerdown', event => {
    const node = event.target.closest('[data-effect-clip]')
    if (!node || locked() || event.button !== 0) return
    selectedId = node.dataset.effectClip
    const clip = selected()
    drag = {clip,node,pointer:event.pointerId,start:clip.start,end:clip.end,
      edge:event.target.dataset.trim,x:event.clientX,scale:duration()/timeline.getBoundingClientRect().width}
    timeline.setPointerCapture(event.pointerId)
  })
  timeline.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return
    const {clip,node,start,end,x,scale,edge} = drag
    const delta = Math.round((event.clientX-x)*scale)
    const limit = project().durationMs || duration()
    if (edge === 'start') clip.start = bound(start+delta,0,end-100)
    else if (edge === 'end') clip.end = bound(end+delta,start+100,limit)
    else { clip.start = bound(start+delta,0,limit-(end-start)); clip.end = clip.start+end-start }
    place(node,clip)
    repaint()
  })
  function finish(event) {
    if (drag?.pointer !== event.pointerId) return
    const {clip,start,end} = drag
    drag = undefined
    if (clip.start !== start || clip.end !== end) change()
    if (event.type === 'pointerup' && clip.start === start && clip.end === end) seek(clip.start)
    openPanel()
    renderLane()
  }
  timeline.addEventListener('pointerup',finish)
  timeline.addEventListener('pointercancel',finish)
  timeline.addEventListener('lostpointercapture',finish)
  timeline.addEventListener('click', event => {
    if (event.detail !== 0 || locked()) return
    const target = event.target.closest('[data-effect-clip]')
    if (!target) return
    selectedId = target.dataset.effectClip
    seek(selected().start)
    openPanel()
    renderLane()
  })
  function paint(ms) {
    const clips = entries()
    if (!clips.length && !painted) return
    painted = Boolean(clips.length)
    const look = videoLook(clips,ms,frame.clientWidth || 540,frame.clientHeight || 960)
    frame.style.background = look.background
    Object.assign(source.style,look.viewport)
    Object.assign(foreground.style,look.viewport,{boxShadow:''})
    Object.assign(video.style,look.media)
    Object.assign(subject.style,look.media)
    treatment.hidden = !(look.opacity || look.bars || look.grain?.opacity)
    grain.hidden = !look.grain?.opacity
    if (!grain.hidden) Object.assign(grain.style,look.grain)
    tint.style.background = look.overlay
    tint.style.opacity = look.opacity
    treatment.style.setProperty('--effect-bar',look.bars * 100 + '%')
  }
  return {renderLane,renderPanel,paint}
}
