import './style.css'
import './workspace.css'
import { observePreview } from './visible-previews.mjs'
import { setupBackgroundPanel } from './background-panel.mjs'
import { setupTimedOverlays } from './timed-overlays.mjs'
import { setupThumbnail } from './thumbnail.mjs'
import { localFont, localImage } from './local-media.mjs'
import { clipSlot } from './timeline-clips.mjs'
import { hasCanvasArtwork, isRaster } from '../shared/canvas-backgrounds.mjs'
import { fontChoice, projectFont, projectFonts, teluguFontFiles, uploadedFontChoice } from '../shared/fonts.mjs'
import { cueSchema, cueText, defaultStyle, fromSrt, languages, makeCue, offlineRomanization, ordered, romanizedAudio, styleSchema, toSrt, typefaces, wordsFromText } from '../shared/captions.mjs'
import { captionCase, captionSize, captionWords, captionStyleFor, catalog, compositionFor, cuePosition, timedWords, trackUsesForeground, usesAnimatedStyle, usesForeground } from '../shared/styles.mjs'
import { icons } from './icons.mjs'
import { foregroundPreview } from './foreground.mjs'
import { setupVideoEffects } from './video-effects.mjs'
import { setupCaptionTransitions } from './caption-transitions.mjs'
import { regionalFamily, regionalLanguages, regionalPresets, regionalSample } from '../shared/regional.mjs'
import { hasMotion } from '../shared/caption-transitions.mjs'
import { projectIdFromLocation, projectPagePath } from '../shared/project-route.mjs'
import { stageReel, takeStagedReel } from '../shared/reel-handoff.mjs'
import { googleSignIn } from './google-sign-in.mjs'
import templateArtBounds from './template-art-bounds.json'
import { captionRenderFps } from '../shared/caption-settle.mjs'
import { setupCaptionSounds } from './caption-sounds.mjs'
import { defaultExportResolution, exportResolutions } from '../shared/export-resolutions.mjs'
import { jobCredits } from '../shared/billing.mjs'

const $ = id => document.getElementById(id)
const one = selector => document.querySelector(selector)
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const icon = name => icons[name] || ''
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon) })
const state = {
  user: null, project: null, trackId: 'original', cueId: null, view: 'templates', filter: 'all', perCaption: false, zoom: 1,
  revision: 0, dirty: false, saving: null, saveTimer: null, playingMs: 0,
  job: null, uploading: false, toastTimer: null,
}
const video = $('video')
const frame = $('frame')
const overlay = $('overlay')
const animatedLayer = $('animated-layer')
const behindLayer = $('behind-layer')
const foreground = foregroundPreview(video, $('foreground-video'), () => paintPlayback())
let foregroundState
let behindPreview
let animatedPreview
let animatedPromise
let animationInput
let committedAnimation
let animationFrame
let transitionPreview
let thumbnailFrame
const dialog = $('dialog')
const track = () => state.project.document.tracks.find(item => item.id === state.trackId)
const selected = () => track().cues.find(cue => cue.id === state.cueId)
const duration = () => Math.max((state.project.durationMs || 0)+(state.project.document.thumbnail?.duration ?? 0), ...track().cues.map(cue => cue.end),
  ...(state.project.document.canvas?.overlays ?? []).map(item=>item.end), 1000)
const effects = setupVideoEffects({
  project: () => state.project, time: () => state.playingMs, duration, seek, change,
  repaint: () => { paintPlayback(); advanceAnimation() },
  openPanel: () => { state.view = 'effects'; renderInspector() }, locked: () => locked(),
})
const locked = () => Boolean(state.job || state.uploading)
const thumbnailImage=document.createElement('img')
thumbnailImage.className='end-thumbnail'
thumbnailImage.alt='End thumbnail'
thumbnailImage.hidden=true
frame.append(thumbnailImage)
const thumbnail=setupThumbnail({panel:$('inspector-content'),lane:$('timeline-thumbnail'),image:thumbnailImage,
  project:()=>state.project,duration,seek,change,refresh:()=>{renderCues();paintPlayback()},
  isOpen:()=>state.view==='thumbnail',open:()=>{state.view='thumbnail';renderInspector()},locked,notice,escape:esc})
const backgrounds = setupBackgroundPanel({panel:$('inspector-content'),frame,lane:$('timeline-backgrounds'),project:()=>state.project,change,
  duration,seek,time:()=>state.playingMs,isOpen:()=>state.view==='backdrop',open:()=>{state.view='backdrop';renderInspector()},
  repaint:()=>{paintPlayback();advanceAnimation()},locked,notice,escape:esc})
const overlays = setupTimedOverlays({panel:$('inspector-content'),lane:$('timeline-overlays'),frame,video,project:()=>state.project,
  time:()=>state.playingMs,duration,change,seek,locked,notice,icon,escape:esc,
  repaint:()=>{paintPlayback();advanceAnimation()},refreshArtwork:()=>{backgrounds.invalidate();paintPlayback()},isOpen:()=>state.view==='overlays',
  openPanel:()=>{state.view='overlays';renderInspector()}})
const railToggle = $('toggle-tools')
function updateRail(collapsed) {
  one('.studio').classList.toggle('tools-collapsed',collapsed)
  railToggle.setAttribute('aria-expanded',!collapsed)
  railToggle.setAttribute('aria-label',collapsed?'Expand sidebar':'Collapse sidebar')
}
try { updateRail(localStorage.getItem('captainhub-tools-collapsed')==='true') } catch { updateRail(false) }
railToggle.onclick = () => {
  const collapsed = railToggle.getAttribute('aria-expanded')==='true'
  updateRail(collapsed)
  try { localStorage.setItem('captainhub-tools-collapsed',String(collapsed)) } catch {}
}
const captionSounds = setupCaptionSounds({
  video, panel: $('inspector-content'), project: () => state.project, track, change,
  lane:$('timeline-sound-effects'),duration,seek,time:()=>state.playingMs,
  openEffects:()=>{state.view='sound-effects';renderInspector()},
  repaint: () => { paintPlayback(); advanceAnimation() }, locked, notice, icon, escape:esc,
})
const transitions = setupCaptionTransitions({
  panel:$('inspector-content'),selected,captionList:() => track().cues,
  trackKey:() => (state.project.id ?? 'workspace') + ':' + state.trackId,locked,change,escape:esc,
  preview(cue, time) {
    if (!cue) transitionPreview = undefined
    else if (transitionPreview?.cue !== cue) {
      transitionPreview = { cue, layers: captionLayers([cue], duration()) }
    }
    if (transitionPreview) transitionPreview.time = time
    paintCaption()
  },
  repaint() { paintPlayback(); advanceAnimation() },
})
const previewTime = (cue, style = state.project.document.style) => usesAnimatedStyle(style,[cue])
  ? Math.min(cue.end - 1, Math.round(cue.start + (cue.end - cue.start) * (hasMotion(cue.transitions) ? 0.52 : 0.77)))
  : cue.start
const apiRoot = () => '/api/projects/' + state.project.id
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const shortTime = ms => {
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.floor(ms / 1000) % 60
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0')
}
const fullTime = ms => shortTime(ms) + '.' + String(Math.floor(ms % 1000 / 10)).padStart(2, '0')

async function api(url, method = 'GET', data) {
  const raw = data instanceof FormData
  const response = await fetch(url, {
    method, headers: data && !raw ? { 'Content-Type': 'application/json' } : {},
    body: raw ? data : data ? JSON.stringify(data) : undefined,
  })
  const result = await response.json()
  if (!response.ok) {
    throw Object.assign(new Error(result.error || result.message || 'The request failed.'), { status: response.status })
  }
  return result
}
function notice(message) {
  $('toast').textContent = message
  $('toast').classList.add('visible')
  clearTimeout(state.toastTimer)
  state.toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 4200)
}
function status(text, name = 'check') {
  $('save-state').innerHTML = icon(name) + '<span>' + esc(text) + '</span>'
}
function updateLock() {
  for (const id of ['translate', 'generate', 'export', 'rename', 'track', 'track-tools', 'add-cue', 'upload', 'projects', 'account', 'new-reel']) $(id).disabled = locked()
  $('inspector-content').inert = locked()
  $('cue-list').inert = locked()
  $('template-panel').inert = locked()
}
function change() {
  animationInput = undefined
  captionSounds.invalidate()
  updateGenerationButton()
  if (!state.project.id) return
  state.dirty = true
  status('Saving…', 'clock')
  clearTimeout(state.saveTimer)
  state.saveTimer = setTimeout(() => save().catch(error => notice(error.message)), 450)
}
async function save() {
  clearTimeout(state.saveTimer)
  if (state.saving) await state.saving
  if (!state.dirty || !state.project.id) return
  state.dirty = false
  state.saving = api(apiRoot(), 'PATCH', {
    revision: state.revision, title: state.project.title, document: state.project.document,
  }).then(result => {
    state.revision = result.revision
    if (!state.dirty) status('All changes saved')
  }).catch(error => {
    state.dirty = true
    status('Edits unsaved', 'clock')
    throw error
  }).finally(() => { state.saving = null })
  await state.saving
  if (state.dirty) await save()
}
window.addEventListener('beforeunload', event => {
  if (state.dirty || state.saving) event.preventDefault()
})

const linkedProjectId = () => projectIdFromLocation(location)

function setProject(project, trackId, { preserveMedia = false, preserveUrl = false } = {}) {
  if (state.project?.id!==project.id) state.perCaption=false
  animationInput = undefined
  captionSounds.invalidate()
  state.project = project
  state.revision = project.revision ?? 0
  state.trackId = project.document.tracks.find(item => item.id === trackId)?.id || project.document.tracks[0].id
  const cues = track().cues
  const initial = cues[0]
  state.cueId = initial?.id
  const entryTime = initial ? previewTime(initial) : 0
  if (!preserveMedia) {
    video.pause()
    if (project.hasMedia) video.src = apiRoot() + '/media'
    else { video.removeAttribute('src'); video.load() }
    video.muted = false
    if (!preserveUrl) {
      const page = project.id ? projectPagePath(state.user.name, project.id) : '/studio'
      history.replaceState(null, '', page + location.search)
    }
    state.zoom = 1
    $('timeline-scroll').scrollLeft = 0
    void loadWaveform(project)
  }
  state.playingMs = preserveMedia ? Math.round(video.currentTime * 1000) || 0 : entryTime
  if (!preserveMedia) seek(entryTime)
  status(project.id ? 'All changes saved' : 'Ready for a video', project.id ? 'check' : 'film')
  render()
}
function openWorkspace(options) {
  setProject({
    title: 'Untitled reel', width: 540, height: 960, fps: 30, durationMs: 0, hasMedia: false,
    document: { style:{ ...defaultStyle }, tracks:[{ id:'original', label:'Original', cues:[] }] },
  }, undefined, options)
}
const hasCaptions = () => state.project.document.tracks.some(track => track.cues.length)
function updateGenerationButton() {
  const regenerate = state.project.id && state.project.hasMedia && hasCaptions()
  $('generate-label').textContent = regenerate ? 'Regenerate captions' : 'Generate captions'
  $('generate-icon').innerHTML = icon(regenerate ? 'rotate-ccw' : 'sparkles')
}
function render() {
  $('project-name').textContent = state.project.title
  updateGenerationButton()
  $('account').innerHTML = state.user ? esc(state.user.name.trim().charAt(0).toUpperCase()) : icon('user-round')
  $('account').title = state.user?.name || 'Sign in'
  $('empty-frame').hidden = state.project.hasMedia
  video.hidden = !state.project.hasMedia
  const { width, height } = state.project
  frame.style.aspectRatio = width + ' / ' + height
  frame.style.setProperty('--aspect', width / height)
  const gcd = (a, b) => b ? gcd(b, a % b) : a
  const divisor = gcd(width, height)
  $('ratio').textContent = divisor > 7 ? width / divisor + ':' + height / divisor : width + ' × ' + height
  $('mute').innerHTML = icon(video.muted ? 'volume-x' : 'volume-2')
  $('track').innerHTML = state.project.document.tracks.map(item => '<option value="' + esc(item.id) + '">' + esc(item.label) + '</option>').join('')
  $('track').value = state.trackId
  renderCues()
  renderInspector()
  paintPlayback()
  updateLock()
}
function renderCues() {
  const cues = ordered(track().cues)
  $('cue-count').textContent = cues.length
  const list = $('cue-list')
  const scroll = list.scrollTop
  list.innerHTML = cues.length ? cues.map((cue, i) => '<button class="cue ' + (cue.id === state.cueId ? 'selected' : '') + '" data-cue="' + esc(cue.id) + '" aria-pressed="' + (cue.id === state.cueId) + '"><span class="cue-index">' + String(i + 1).padStart(2, '0') + '</span><span class="cue-caption"><span class="cue-time">' + fullTime(cue.start) + ' – ' + fullTime(cue.end) + '</span><span class="cue-text">' + esc(cueText(cue)) + '</span></span></button>').join('')
    : '<div class="blank">' + icon('captions') + '<p>No captions in this track.</p><small>Generate, import an SRT, or add a caption.</small></div>'
  list.scrollTop = scroll
  const total = duration()
  $('seek').max = total
  const tickCount = 6 * state.zoom
  $('timeline-track').style.width = state.zoom * 100 + '%'
  $('zoom-level').value = state.zoom + '×'
  $('zoom-out').disabled = state.zoom <= 1
  $('zoom-in').disabled = state.zoom >= 8
  $('timeline-scale').innerHTML = Array.from({ length: tickCount + 1 }, (_, index) => '<span>' + shortTime(total * index / tickCount) + '</span>').join('')
  $('timeline-words').innerHTML = cues.flatMap(cue => timedWords(cue).map((word,index) =>
    clipSlot('top:4px;left:'+word.startMs*100/total+'%;width:'+Math.max(.06,(word.endMs-word.startMs)*100/total)+'%',
      '<button type="button" tabindex="-1" class="timeline-word" data-cue="'+esc(cue.id)+'" data-time="'+word.startMs+
      '" title="'+esc(word.text)+'">'+esc(word.text)+'</button>',
      'data-delete-word="'+index+'" data-word-cue="'+esc(cue.id)+'" tabindex="-1"','Delete word'))).join('')
  $('timeline-cues').innerHTML = cues.map(cue => {
    const length = (cue.end - cue.start) * 100 / total
    return clipSlot('top:5px;left:'+cue.start*100/total+'%;width:'+length+'%',
      '<button type="button" class="timeline-cue '+(cue.id===state.cueId?'selected':'')+'" data-cue="'+esc(cue.id)+
      '" title="'+esc(cueText(cue))+'">'+esc(cueText(cue))+'</button>',
      'data-delete-timeline-cue="'+esc(cue.id)+'"','Delete caption')
  }).join('')
  effects.renderLane()
  overlays.renderLane()
  captionSounds.renderLane()
  thumbnail.renderLane()
  backgrounds.renderLane()
}
async function loadWaveform(project) {
  $('waveform-path').removeAttribute('d')
  if (!project.id || !project.hasMedia) return
  try {
    const route = '/api/projects/' + project.id + '/waveform'
    const peaks = await api(route)
    if (state.project.id !== project.id || !Array.isArray(peaks)) return
    const path = peaks.map((peak, index) => {
      const height = Math.max(.45, clamp(Number(peak) || 0, 0, 100) * .129)
      return 'M' + ((index + .5) * 600 / peaks.length).toFixed(2) + ' ' + (14 - height).toFixed(2) + 'v' + (height * 2).toFixed(2)
    })
    $('waveform-path').setAttribute('d', path.join(' '))
  } catch { /* Video playback is available when the audio preview is unavailable. */ }
}
function zoomTimeline(factor) {
  state.zoom = clamp(state.zoom * factor, 1, 8)
  renderCues()
  const rail = $('timeline-scroll')
  rail.scrollLeft = Math.max(0, state.playingMs / duration() * $('timeline-track').offsetWidth - rail.clientWidth / 2)
}
$('zoom-in').onclick = () => zoomTimeline(2)
$('zoom-out').onclick = () => zoomTimeline(.5)
function chooseCue(id, edit = false) {
  state.cueId = id
  if (edit) state.view = 'text'
  const cue = selected()
  if (cue) seek(previewTime(cue))
  renderCues()
  renderInspector()
  paintPlayback()
}
async function prepareForeground(entry) {
  const url = '/api/projects/' + entry.id
  try {
    let job = entry.approved ? await api(url + '/foreground', 'POST', {}) : await api(url+'/foreground')
    if(!job){
      entry.message='Foreground detection uses '+jobCredits('foreground',state.project.durationMs)+' credits.'
      entry.retry=true
      if(foregroundState===entry)paintPlayback()
      return
    }
    while (['queued', 'running'].includes(job.state) && foregroundState === entry) {
      await new Promise(resolve => setTimeout(resolve, 1200))
      if (foregroundState !== entry) return
      job = await api(url + '/jobs/' + job.id)
    }
    if (job.state !== 'done') throw new Error(job.error || 'Foreground detection failed.')
    entry.url = url + '/foreground/video'
    entry.message = ''
  } catch (error) {
    entry.retry = true
    entry.message = error.message
  }
  if (foregroundState === entry) paintPlayback()
}
function foregroundSource(enabled) {
  if (!enabled || !state.project.hasMedia) {
    $('foreground-status').hidden = true
    return ''
  }
  const id = state.project.id
  if (!id) return ''
  if (foregroundState?.id !== id) {
    foregroundState = { id, message: 'Preparing the foreground…' }
    void prepareForeground(foregroundState)
  }
  const {message, retry, url} = foregroundState
  $('foreground-status').hidden = !message
  if ($('foreground-message').textContent !== message) $('foreground-message').textContent = message
  $('foreground-retry').hidden = !retry
  return url || ''
}
$('foreground-retry').onclick = () => {
  if(locked()||!state.project.id||!confirm('Run foreground detection for '+jobCredits('foreground',state.project.durationMs)+' credits?'))return
  foregroundState={id:state.project.id,approved:true,message:'Preparing the foreground…'}
  void prepareForeground(foregroundState)
  paintPlayback()
}
function paintPlayback() {
  const ms = state.playingMs
  thumbnail.paint(ms)
  effects.paint(ms)
  backgrounds.paint(ms)
  overlays.paint()
  captionSounds.tick(ms)
  const total = duration()
  $('playhead').textContent = fullTime(ms)
  $('duration').textContent = fullTime(total)
  $('seek').value = ms
  $('timeline-marker').style.left = clamp(ms / total * 100, 0, 100) + '%'
  if (!video.paused && state.zoom > 1) {
    const rail = $('timeline-scroll')
    const position = ms / total * $('timeline-track').offsetWidth
    if (position < rail.scrollLeft || position > rail.scrollLeft + rail.clientWidth - 14) rail.scrollLeft = position - 20
  }
  paintCaption(total)
}
function captionLayers(cues, total) {
  const { document: { style }, width, height } = state.project
  const dimensions = { width, height, fps: captionRenderFps, durationMs: total }
  const front = compositionFor(cues, style, dimensions)
  const depth = trackUsesForeground(style,cues)
  const behind = depth ? { ...front, layer: 'behind' } : null
  const flat = depth ? compositionFor(cues, style, dimensions, { foreground:false }) : null
  if (depth) front.layer = 'front'
  return { front, behind, flat }
}
function paintCaption(total = duration()) {
  const ms = state.playingMs
  const captionMs = transitionPreview?.time ?? ms
  const cue = video.paused ? selected() : null
  const active = transitionPreview?.cue ?? (cue && ms >= cue.start && ms < cue.end ? cue :
    track().cues.find(item => ms >= item.start && ms < item.end))
  const style = state.project.document.style
  const animated = Boolean(transitionPreview) || usesAnimatedStyle(style,track().cues)
  const activeStyle = captionStyleFor(style,active)
  const depth = Boolean(active && usesForeground(activeStyle))
  const maskUrl = foregroundSource(depth)
  const showBehind = foreground.update(depth && active ? maskUrl : '', ms)
  overlay.dataset.cue = active?.id || ''
  animatedLayer.dataset.cue = active?.id || ''
  behindLayer.dataset.cue = active?.id || ''
  let input
  let behind
  if (animated && !style.hidden) {
    const layers = transitionPreview?.layers ?? (animationInput ??= captionLayers(track().cues, total))
    input = (!showBehind && layers.flat) || layers.front
    behind = layers.behind
    if (animatedPreview) animatedPreview.update(input, captionMs)
    else if (!animatedPromise) {
      animatedPromise = import('./animated-preview.tsx').then(({ mountAnimatedPreview }) => {
        animatedPreview = mountAnimatedPreview(animatedLayer, error => {
          committedAnimation = undefined
          paintCaption()
          notice('The animation preview could not load. The style is still selected. ' + error.message)
        }, animation => {
          committedAnimation = animation
          paintCaption()
        })
        behindPreview = mountAnimatedPreview(behindLayer, error => notice('The behind-object preview could not load. ' + error.message))
        paintCaption()
      }).catch(() => {
        committedAnimation = undefined
        notice('Refresh the editor to load the updated animation preview.')
      })
    }
  } else {
    committedAnimation = undefined
    animatedPreview?.update(null, ms)
  }
  const showAnimation = Boolean(active && animated && !style.hidden && committedAnimation &&
    (committedAnimation === input || (committedAnimation.style.name === input?.style.name && committedAnimation.layer === input?.layer)))
  animatedLayer.hidden = !showAnimation
  behindLayer.hidden = !showAnimation || !showBehind
  behindPreview?.update(behind ?? null, captionMs)
  overlay.hidden = !active || Boolean(style.hidden) || showAnimation
  if (overlay.hidden) return
  const position = cuePosition(active)
  overlay.style.left = position.x + '%'
  overlay.style.top = position.y + '%'
  overlay.classList.toggle('editing', video.paused && active.id === state.cueId)
  overlay.classList.toggle('outlined', style.outline)
  overlay.style.fontFamily = '"' + style.font + '", "Studio Telugu", "Studio Tamil", "Studio Devanagari", "Studio Kannada", "Studio Malayalam", "Studio Bengali", "Studio Gujarati", "Studio Punjabi", "Studio Odia", "Studio Urdu", sans-serif'
  overlay.style.fontWeight = style.bold ? '700' : '400'
  overlay.style.fontSize = 'calc(' + captionSize(style, state.project) + ' * var(--frame-unit))'
  overlay.style.background = (style.background ? style.background === 'solid' : style.box) ? style.backdrop : 'transparent'
  overlay.classList.toggle('boxed', style.box)
  const words = captionWords(active, activeStyle)
  overlay.innerHTML = words.map((word, index) => (index === 0 ? '' : word.line === words[index - 1].line ? ' ' : '<br>') +
    '<span dir="auto" style="color:' + (word.color || (word.emphasis ? style.highlight : style.color)) + '">' + esc(style.caseMode ? word.text : captionCase(word.text, style)) + '</span>').join('')
}
new ResizeObserver(([entry]) => {
  frame.style.setProperty('--frame-unit', entry.contentRect.height / 100 + 'px')
}).observe(frame)
function seek(ms) {
  stopThumbnailPlayback()
  state.playingMs = clamp(ms, 0, duration())
  if (Number.isFinite(video.duration)) video.currentTime = Math.min(video.duration, state.playingMs / 1000)
  paintPlayback()
}
function stopThumbnailPlayback() {
  if (thumbnailFrame===undefined) return
  cancelAnimationFrame(thumbnailFrame)
  thumbnailFrame=undefined
  $('play').innerHTML=icon('play')
}
function playThumbnail() {
  const owner=state.project
  const start=performance.now()-Math.max(0,state.playingMs-owner.durationMs)
  video.pause()
  $('play').innerHTML=icon('pause')
  const tick=now=>{
    if (state.project!==owner || !owner.document.thumbnail) return stopThumbnailPlayback()
    const end=owner.durationMs+owner.document.thumbnail.duration
    state.playingMs=Math.min(end,owner.durationMs+Math.round(now-start))
    paintPlayback()
    if (state.playingMs>=end) stopThumbnailPlayback()
    else thumbnailFrame=requestAnimationFrame(tick)
  }
  thumbnailFrame=requestAnimationFrame(tick)
}
function pausePlay() {
  if (!state.project.hasMedia) { notice('Upload a video to play the preview.'); return }
  if (thumbnailFrame!==undefined) return stopThumbnailPlayback()
  const item=state.project.document.thumbnail
  if (item && state.playingMs>=state.project.durationMs) {
    if (state.playingMs<state.project.durationMs+item.duration) return playThumbnail()
    seek(0)
  }
  if (video.paused) {
    const sound = state.project.document.captionSound
    if ((sound?.id && sound.id !== 'none' && sound.volume) || state.project.document.soundEffects?.length) captionSounds.unlock()
    video.play().catch(() => notice('This video could not be played.'))
  }
  else video.pause()
}
video.addEventListener('loadedmetadata', () => { video.currentTime = Math.min(video.duration, state.playingMs / 1000) })
for (const event of ['loadeddata', 'seeked']) video.addEventListener(event, () => {
  if (state.project && trackUsesForeground(state.project.document.style,track().cues)) paintPlayback()
})
video.addEventListener('timeupdate', () => {
  const thumb=state.project?.document.thumbnail
  if (thumb && state.playingMs>=state.project.durationMs) return
  if (Math.abs(video.currentTime * 1000 - state.playingMs) < 50 && video.paused) return
  state.playingMs = Math.min(thumb ? state.project.durationMs-1 : Infinity,Math.round(video.currentTime * 1000))
  paintPlayback()
})
video.addEventListener('ended',()=>{
  if (!state.project?.document.thumbnail || state.playingMs>=state.project.durationMs) return
  state.playingMs=state.project.durationMs
  playThumbnail()
})
for (const type of ['play', 'pause']) video.addEventListener(type, () => {
  $('play').innerHTML = icon(video.paused && thumbnailFrame===undefined ? 'play' : 'pause')
  if (state.project) paintPlayback()
  if (type === 'play') advanceAnimation()
})
function advanceAnimation() {
  if (animationFrame != null || video.paused || video.ended) return
  animationFrame = requestAnimationFrame(() => {
    animationFrame = undefined
    if (video.paused || video.ended) return
    const sound = state.project.document.captionSound
    if (usesAnimatedStyle(state.project.document.style,track().cues) || state.project.document.canvas?.background || state.project.document.canvas?.backgrounds?.length || state.project.document.canvas?.overlays?.length || state.project.document.videoEffects?.length || (sound?.id !== 'none' && sound?.volume) || state.project.document.soundEffects?.length) {
      state.playingMs = Math.min(state.project.document.thumbnail?state.project.durationMs-1:Infinity,Math.round(video.currentTime * 1000))
      paintPlayback()
      advanceAnimation()
    }
  })
}
$('play').onclick = pausePlay
$('rewind').onclick = () => seek(0)
$('forward').onclick = () => seek(duration())
$('mute').onclick = () => { video.muted = !video.muted; $('mute').innerHTML = icon(video.muted ? 'volume-x' : 'volume-2') }
$('seek').oninput = event => seek(Number(event.target.value))
function seekTimeline(event) {
  const bounds = $('timeline-track').getBoundingClientRect()
  seek(Math.round(clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * duration()))
}
$('timeline-scale').onclick = seekTimeline
$('waveform').onclick = seekTimeline
$('timeline-words').onclick = event => {
  if (locked()) return
  const deletion=event.target.closest('[data-delete-word]')
  if (deletion) {
    const cue=track().cues.find(item=>item.id===deletion.dataset.wordCue)
    if (!cue) return
    const tokens=cue.words.filter(word=>word.text!=='\n')
    const token=tokens[Number(deletion.dataset.deleteWord)]
    if (!token) return
    if (tokens.length===1) return removeTimelineCue(cue.id)
    cue.words=cue.words.filter(word=>word!==token)
    cue.words=cue.words.filter((word,index,words)=>word.text!=='\n' ||
      (index>0 && index<words.length-1 && words[index-1].text!=='\n'))
    change()
    chooseCue(cue.id)
    return
  }
  const word = event.target.closest('[data-time]')
  if (!word) return
  video.pause()
  chooseCue(word.dataset.cue)
  seek(Number(word.dataset.time))
}
$('fullscreen').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else $('preview').requestFullscreen().catch(() => notice('Fullscreen is unavailable in this browser.'))
}
$('track').onchange = event => {
  animationInput = undefined
  state.trackId = event.target.value
  chooseCue(ordered(track().cues)[0]?.id)
}
for (const id of ['cue-list', 'timeline-cues']) $(id).onclick = event => {
  if (locked()) return
  const deletion=event.target.closest('[data-delete-timeline-cue]')
  if (deletion) return removeTimelineCue(deletion.dataset.deleteTimelineCue)
  const cue = event.target.closest('[data-cue]')
  if (cue) { video.pause(); chooseCue(cue.dataset.cue, id === 'cue-list') }
}
function removeTimelineCue(id) {
  const cues=ordered(track().cues)
  const index=cues.findIndex(cue=>cue.id===id)
  if (index<0) return
  track().cues=cues.filter(cue=>cue.id!==id)
  const next=state.cueId===id ? (cues[index+1] ?? cues[index-1])?.id : state.cueId
  change()
  chooseCue(next)
}

let drag
function grabCaption(event) {
  if (drag || locked() || event.button !== 0) return
  const target = event.currentTarget
  const cue = track().cues.find(item => item.id === target.dataset.cue)
  if (!cue) return
  event.preventDefault()
  video.pause()
  state.cueId = cue.id
  const rect = frame.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const { x, y } = cuePosition(cue)
  drag = { cue, rect, target, pointerId:event.pointerId, offsetX: event.clientX - rect.left - x * rect.width / 100, offsetY: event.clientY - rect.top - y * rect.height / 100 }
  target.classList.add('dragging')
  target.focus({ preventScroll: true })
  target.setPointerCapture(event.pointerId)
}
function moveCaption(event) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const { cue, rect, offsetX, offsetY } = drag
  cue.x = Math.round(clamp((event.clientX - rect.left - offsetX) / rect.width * 100, 0, 100) * 10) / 10
  cue.y = Math.round(clamp((event.clientY - rect.top - offsetY) / rect.height * 100, 0, 100) * 10) / 10
  cue.positionOverride = true
  animationInput = undefined
  paintPlayback()
}
function finishDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return
  drag.target.classList.remove('dragging')
  drag = undefined
  change()
  renderCues()
  renderInspector()
}
function nudgeCaption(event) {
  const axis = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
  const cue = track().cues.find(item => item.id === event.currentTarget.dataset.cue)
  if (!axis || !cue || locked()) return
  event.preventDefault()
  const { x, y } = cuePosition(cue)
  cue.x = clamp(x + axis[0], 0, 100)
  cue.y = clamp(y + axis[1], 0, 100)
  cue.positionOverride = true
  change()
  renderInspector()
  paintPlayback()
}
for (const target of [overlay, animatedLayer, behindLayer]) {
  target.onpointerdown = grabCaption
  target.onpointermove = moveCaption
  target.onpointerup = finishDrag
  target.onpointercancel = finishDrag
  target.onlostpointercapture = finishDrag
  target.onkeydown = nudgeCaption
}
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || dialog.open || event.target.closest('input, textarea, select, button, a, [contenteditable]')) return
  event.preventDefault()
  pausePlay()
})

const styleById = new Map(catalog.map(preset => [preset.id, preset]))
const newestFirst = [...catalog].reverse()
const styleFilters = [
  ['all', 'All', () => true],
  ['shine', 'Shine', preset => preset.group === 'Shine'],
  ['behind', 'Behind objects', preset => preset.group === 'Behind objects'],
  ['reference', 'Reference styles', preset => preset.group === 'Reference styles'],
  ['hooks', 'Hook Collection', preset => preset.group === 'Hook Collection'],
  ['real-estate', 'Real Estate', preset => preset.group === 'Real Estate'],
  ['regional', 'Regional', preset => preset.group === 'Regional'],
  ['original', 'Original', preset => preset.group === 'Original'],
  ['lyrics', 'Lyrics', preset => preset.group === 'Lyrics'],
  ['studio', 'Studio', preset => preset.group === 'Studio' || preset.id === 'clean'],
]
const clipDimensions = {width: 640, height: 360, fps: captionRenderFps, durationMs: 1600}
const templateCue = makeCue('Earn $5,000 with one good idea.', 0, 1600)
templateCue.words[1].marked = true
const regionalPicker = $('regional-language')
regionalPicker.innerHTML = regionalLanguages.map(([code,name]) => '<option value="' + code + '">' + esc(name) + '</option>').join('')
const previewLanguage = () => regionalLanguages.find(([code]) => code === regionalPicker.value) || regionalLanguages[0]
const previewRegion = (id, language) => regionalSample(language,regionalPresets[id])
const depthExamples = {
  'silk-rise': { photo:3, title:'Story', line:'Tell your own' },
  'neon-drift': { photo:4, title:'CREATE', line:'Make room to' },
  'silver-arc': { photo:2, title:'VOICE', line:'Find your own' },
  'gold-wipe': { photo:5, title:'HOME', line:'Let’s find your' },
  'echo-drop': { photo:0, title:'AHEAD', line:'Keep moving' },
}
function depthArtwork(preset) {
  const { photo, title, line } = depthExamples[preset.id]
  return '<span class="depth-art depth-' + preset.id + '" data-portrait="' + photo + '">' +
    '<span class="depth-photo"></span><strong class="depth-headline">' + esc(title) + '</strong>' +
    '<span class="depth-behind template-animation"></span><span class="depth-person"></span>' +
    '<span class="depth-line">' + esc(line) + '</span><span class="depth-front template-animation"></span></span>'
}
function regionalCard(id, language) {
  const lines = previewRegion(id,language)
  const rows = regionalPresets[id].reference.rows
  return '<span class="regional-art" dir="auto" style="font-family:&quot;' + regionalFamily(language[2]) + '&quot;">' + lines.map((line,index) => {
    const row=rows[index]
    const paint=row.gradient ? 'background-image:linear-gradient(' + row.gradient.join(',') + ');background-clip:text;color:transparent;' : 'color:' + (row.color || '#fff') + ';'
    return '<span style="' + paint + 'font-size:' + row.scale * 100 + '%;font-weight:' + row.font.weight + ';' +
      'translate:' + (row.x || 0) * 100 + '% ' + (row.y || 0) + 'em;' +
      (row.glow ? 'text-shadow:0 0 8px ' + row.glow + ';' : row.hardShadow ? 'text-shadow:2px 2px #251703;' : '') +
      (row.plate ? 'background:' + row.plate + ';padding:3px 6px;border-radius:4px;' : '') + '">' + esc(line) + '</span>'
  }).join('') + '</span>'
}
function templateArtwork(preset, animation) {
  const artId = preset.id.replace(':', '-')
  const [width, height, left, top, cropWidth, cropHeight] = templateArtBounds[artId] || [640, 360, 0, 0, 640, 360]
  // Fit the visible lettering instead of shrinking the transparent video frame around it.
  const crop = `--art-ratio:${cropWidth / cropHeight};--art-width:${100 * width / cropWidth}%;--art-height:${100 * height / cropHeight}%;` +
    `--art-left:${-100 * left / cropWidth}%;--art-top:${-100 * top / cropHeight}%`
  return '<span class="template-composition" style="' + crop + '"><img loading="lazy" decoding="async" alt="" src="/template-art/' + artId + '.png">' + animation + '</span>'
}
const cardAnimations = new Map()
let previewObservers = []
function stopTemplate(card) {
  const previous = cardAnimations.get(card)
  if (!previous) return
  cardAnimations.delete(card)
  cancelAnimationFrame(previous.frame)
  previous.players?.forEach(player => player.destroy())
  previous.card.classList.remove('playing-template')
}
function cancelCardAnimation() {
  previewObservers.forEach(disconnect => disconnect())
  previewObservers = []
  for (const card of cardAnimations.keys()) stopTemplate(card)
}
function renderTemplates() {
  const scroll = $('template-grid').scrollTop
  cancelCardAnimation()
  $('style-filters').innerHTML = styleFilters.map(([key,label]) => '<button class="filter-chip" type="button" data-filter="' + key + '" aria-pressed="' + (key === state.filter) + '">' + label + (key === 'all' ? ' <span>' + catalog.length + '</span>' : '') + '</button>').join('')
  const query = $('style-search').value.toLowerCase().trim()
  const personal = state.view==='my-templates'
  $('style-filters').hidden = personal
  const choose = styleFilters.find(([key]) => key === state.filter)[2]
  const matches = (state.filter === 'all' ? newestFirst : catalog).filter(preset=>choose(preset) &&
    (!query || [preset.label,preset.description].join(' ').toLowerCase().includes(query)))
  const cue = selected()
  if (!cue) state.perCaption = false
  const style = state.perCaption ? captionStyleFor(state.project.document.style,cue) : state.project.document.style
  $('current-style').textContent = style.hidden ? 'Captions hidden' : style.referenceName || styleById.get(style.preset||'clean').label
  if (personal) {
    regionalPicker.hidden = true
    $('template-scope').innerHTML = ''
    const saved = personalTemplates().map((entry,index)=>({entry,index})).filter(({entry})=>entry.name.toLowerCase().includes(query))
    $('template-grid').innerHTML = saved.map(({entry,index})=>'<button type="button" class="template-card saved-template" data-saved-template="'+index+
      '"><span class="template-art">'+(!entry.style.referenceDesign&&isRaster(entry.thumbnail)?'<img src="'+entry.thumbnail+'" alt="">':'')+
      '<span class="saved-template-sample" style="color:'+entry.style.color+'">'+esc(entry.style.referenceDesign?.sample || 'Make it yours.')+
      '</span><span class="template-animation"></span></span><span class="template-name">'+esc(entry.name)+'</span></button>').join('') ||
      '<div class="blank">'+(query?'No saved templates match your search.':'Create a template from an image or save your current style in Customize.')+'</div>'
    previewObservers = [...$('template-grid').querySelectorAll('[data-saved-template]')].map((card,i)=>
      observePreview(card, visible => visible ? animateTemplate(card, saved[i].entry) : stopTemplate(card)))
    $('template-grid').scrollTop = scroll
    return
  }
  $('template-scope').innerHTML = '<label>Apply template to<select id="template-target"><option value="all">All captions (default)</option>'+
    '<option value="one"'+(state.perCaption?' selected':'')+(cue?'':' disabled')+'>Selected caption</option></select></label>'+
    (state.perCaption && cue?.template ? '<button type="button" class="link-button" id="reset-cue-template">Use default</button>' : '')
  const language = previewLanguage()
  regionalPicker.hidden = !matches.some(preset => preset.group === 'Regional')
  if (!regionalPicker.hidden) import('./animated-preview.tsx').then(module => module.loadRegionalPreviewFonts(language[3])).catch(() => {})
  $('template-grid').innerHTML = matches.length ? matches.map(preset => {
    const {id,label,description} = preset
    const isSelected = !style.hidden && (id === 'clean' ? !style.preset && !style.referenceDesign : style.preset === id)
    const regional = preset.group === 'Regional'
    const animation = '<span class="template-animation"></span>'
    const sample = depthExamples[id] ? depthArtwork(preset) : regional ? regionalCard(id, language) + animation : id === 'clean'
      ? '<span class="clean-sample">The little <b>things.</b></span>' + animation : templateArtwork(preset, animation)
    return '<button type="button" class="template-card" data-preset="' + id + '" aria-pressed="' + isSelected + '" title="' + esc(description) + '"><span class="template-art" aria-hidden="true">' + sample + '</span><span class="template-name">' + esc(label + (regional ? ' ' + language[1] : '')) + '</span></button>'
  }).join('') : '<div class="blank">No styles match your search.</div>'
  $('template-grid').scrollTop = scroll
  previewObservers = [...$('template-grid').querySelectorAll('[data-preset]')].map(card =>
    observePreview(card, visible => visible ? animateTemplate(card) : stopTemplate(card)))
}
function animateTemplate(card, personal) {
  const preset = personal ? {id:'personal',style:personal.style,sample:personal.style.referenceDesign?.sample || 'Make it yours.'} : styleById.get(card?.dataset.preset)
  if (!preset || cardAnimations.has(card)) return
  const active = {card}
  cardAnimations.set(card, active)
  import('./animated-preview.tsx').then(({ mountAnimatedPreview }) => {
    if (cardAnimations.get(card) !== active) return
    const depth = depthExamples[preset.id]
    const dimensions = depth ? { ...clipDimensions, width:360, height:540 } : clipDimensions
    const sample = depth ? depth.line + ' ' + depth.title : preset.group === 'Regional' ? previewRegion(preset.id,previewLanguage()).join('\n') : preset.sample
    const example = sample ? makeCue(sample,0,dimensions.durationMs) : templateCue
    if (depth) example.words.at(-1).marked = true
    const cue = personal || ['Hook Collection', 'Regional', 'Lyrics', 'Real Estate', 'Shine', 'Behind objects'].includes(preset.group) || preset.id === 'clean'
      ? { ...example, positionOverride: true, y: depth ? 62 : 50 } : example
    const animation = compositionFor([cue], preset.style, dimensions)
    const layers = depth ? [['.depth-behind','behind'],['.depth-front','front']] : [['.template-animation','all']]
    const inputs = layers.map(([,layer]) => ({...animation,layer}))
    // Style SVGs have reusable mask IDs. A thumbnail must not resolve masks from the main preview.
    let ready = 0
    active.players = layers.map(([selector]) => {
      const element = card.querySelector(selector)
      const host = element.shadowRoot || element.attachShadow({mode:'open'})
      return mountAnimatedPreview(host, () => stopTemplate(card), () => {
        if (++ready === layers.length) card.classList.add('playing-template')
      })
    })
    const start = performance.now()
    const next = now => {
      if (cardAnimations.get(card) !== active) return
      active.players.forEach((player, index) => player.update(inputs[index], (Math.floor((now-start)*.015)/.015) % dimensions.durationMs))
      active.frame = requestAnimationFrame(next)
    }
    active.frame = requestAnimationFrame(next)
  }).catch(() => { if (cardAnimations.get(card) === active) stopTemplate(card) })
}
$('style-filters').onclick = event => {
  const filter = event.target.closest('[data-filter]')
  if (!filter) return
  state.filter = filter.dataset.filter
  $('style-search').value = ''
  $('template-grid').scrollTop = 0
  renderTemplates()
  $('style-filters').querySelector('[aria-pressed="true"]').focus()
}
$('style-search').oninput = () => {
  $('template-grid').scrollTop = 0
  renderTemplates()
}
regionalPicker.onchange = renderTemplates
$('template-grid').onclick = event => {
  const saved = event.target.closest('[data-saved-template]')
  if (saved && !locked()) {
    applyPersonalTemplate(personalTemplates()[Number(saved.dataset.savedTemplate)])
    return
  }
  const card = event.target.closest('[data-preset]')
  if (!card || locked()) return
  if (state.perCaption && selected()) {
    selected().template=card.dataset.preset
    refreshCueTemplate()
  } else applyPreset(card.dataset.preset)
}
function refreshCueTemplate() {
  change()
  if (video.paused && selected()) seek(previewTime(selected(),captionStyleFor(state.project.document.style,selected())))
  renderInspector()
  paintPlayback()
  advanceAnimation()
}
$('template-scope').onchange = event => {
  if (event.target.id!=='template-target' || locked()) return
  state.perCaption=event.target.value==='one'
  renderTemplates()
  $('template-target').focus()
}
$('template-scope').onclick = event => {
  if (event.target.id!=='reset-cue-template' || !selected() || locked()) return
  delete selected().template
  refreshCueTemplate()
}
$('create-image-template').onclick = () => { if (!locked()) showImageTemplateDialog() }
function applyPreset(id) {
  const preset = styleById.get(id)
  if (!preset) return
  const previous = state.project.document.style
  state.project.document.style = { ...structuredClone(preset.style), transition: previous.transition, motion: previous.motion, background: previous.background, scale: previous.scale }
  if (previous.uploadedFont) state.project.document.style.uploadedFont = previous.uploadedFont
  if (previous.uploadedFonts) state.project.document.style.uploadedFonts = previous.uploadedFonts
  if (previous.background === 'solid') state.project.document.style.backdrop = previous.backdrop
  change()
  for (const card of $('template-grid').querySelectorAll('[data-preset]')) card.setAttribute('aria-pressed', card.dataset.preset === id)
  $('current-style').textContent = preset.label
  const cue = track().cues.find(item => state.playingMs >= item.start && state.playingMs < item.end) || selected() || ordered(track().cues)[0]
  if (video.paused && cue) {
    state.cueId = cue.id
    seek(previewTime(cue))
    renderCues()
  }
  paintPlayback()
  advanceAnimation()
  notice(cue ? preset.label + ' is the default caption template.' : preset.label + ' selected. Add captions to preview it.')
}
const palette = [['White','#ffffff'],['Black','#15101d'],['Lemon','#fbdc59'],['Mint','#4de4ad'],['Sky','#70cbff'],['Blue','#526bf2'],['Coral','#ff665f'],['Peach','#ffa981'],['Pink','#f87cbc'],['Lilac','#a87bff']]
const personalTemplatesKey = 'caption-studio-personal-styles-v1'
function personalTemplates() {
  try {
    const list = JSON.parse(localStorage.getItem(personalTemplatesKey) || '[]')
    return list.filter(item => typeof item?.name === 'string' && item.name.length <= 40 && styleSchema.safeParse(item.style).success)
  } catch { return [] }
}
function savePersonalTemplate(entry) {
  const entries = personalTemplates().filter(item=>item.name.toLowerCase()!==entry.name.toLowerCase())
  try { localStorage.setItem(personalTemplatesKey,JSON.stringify([entry,...entries].slice(0,20))) }
  catch { throw new Error('This browser has no space left for another template.') }
}
function applyPersonalTemplate(template) {
  if (!template) return
  const previous = state.project.document.style
  const library = [...new Map([...(previous.uploadedFonts ?? []),...(template.style.uploadedFonts ?? [])].map(font=>[font.id,font])).values()]
  const style = styleSchema.safeParse({...template.style,uploadedFont:template.style.uploadedFont ?? previous.uploadedFont,uploadedFonts:library})
  if (!style.success) return notice('This template would exceed the project font library limit.')
  state.project.document.style = style.data
  change()
  renderInspector()
  if (video.paused && selected()) seek(previewTime(selected()))
  paintPlayback()
  advanceAnimation()
  notice(template.name+' applied as the default caption style.')
}
function showImageTemplateDialog() {
  showDialog('Create template from image',field('Template name','name','text','required maxlength="40"')+
    field('Reference image','image','file','required accept="image/png,image/jpeg,image/webp"')+
    '<p>AI studies the lettering, layout, gradients, and finishes to make an editable caption style. Costs 1 credit.</p>','Analyze and save',async (form,button)=>{
      const name=String(form.get('name')).trim()
      if (!name) throw new Error('Enter a template name.')
      const image=await localImage(form.get('image'),768)
      if (button) button.textContent='Analyzing lettering…'
      try {
        const {design}=await api('/api/template-reference','POST',{image:image.data})
        const headline=design.rows[design.focus]
        const style=styleSchema.parse({...defaultStyle,font:headline.font,bold:headline.bold,
          color:design.rows[0].color,highlight:headline.gradient?.[0] ?? headline.color,
          referenceDesign:design,referenceName:name,overrides:[]})
        savePersonalTemplate({name,style})
        state.view='my-templates'
        $('style-search').value=''
        $('template-grid').scrollTop=0
        renderInspector()
        notice(name+' saved to My Templates.')
      } finally { if (button) button.textContent='Analyze and save' }
    })
}
function fontPicker(style, index) {
  const base = index === undefined
  const row = base ? style : style.lineTypography?.[index] || {}
  const own = row.useUploadedFont && projectFont(style,row.uploadedFontId)
  const inherited = base ? 'Template font' : 'Use caption font'
  const selected = own ? 'local:'+own.id : (base && (style.preset || style.referenceDesign) && !style.overrides?.includes('font') ? '' : row.font || '')
  const fonts = [['', inherited, null],
    ...projectFonts(style).map(font=>['local:'+font.id,font.name,uploadedFontChoice(font)]),
    ...typefaces.map(name => [name,name,fontChoice(name)])]
  const fontStyle = face => face ? ' style="font-family:&quot;' + esc(face.family) + '&quot;;font-weight:' + face.weight + '"' : ''
  const chosen = fonts.find(([value])=>value===selected) || fonts[0]
  const label = base ? 'Caption font' : 'Line ' + (index + 1) + ' font'
  return '<details class="font-picker" data-font-picker="' + (base?'base':index) + '"><summary aria-label="' + label + '"><span' + fontStyle(chosen[2]) + '>' +
    esc(chosen[1]) + '</span>' + icon('chevron-right') + '</summary><div class="font-menu" aria-label="' + label + ' choices">' +
    fonts.map(([value,name,face])=>'<button type="button" data-font-choice="' + esc(value) + '" aria-pressed="' + (value===selected) + '"' +
      fontStyle(face) + '>' + esc(name) + (teluguFontFiles.has(face?.file)?' <span class="font-script-sample" lang="te">తెలుగు</span>':'') + '</button>').join('') + '</div></details>'
}
function lineFontControls(style, modes) {
  return [0, 1].map(index => {
    const row = style.lineTypography?.[index] || {}
    const label = 'Line ' + (index + 1)
    const scale = row.scale ?? 100
    return '<div class="line-font-row"><label>' + label + '</label>' + fontPicker(style,index) +
      '<div class="line-scale"><button type="button" aria-label="Decrease ' + label + ' size" data-line-size="' + index + '" data-step="-5">−</button><output>' + scale + '%</output>' +
      '<button type="button" aria-label="Increase ' + label + ' size" data-line-size="' + index + '" data-step="5">+</button></div>' +
      '<div class="case-choices">' + modes.map(([key, mode, example]) => '<button type="button" aria-label="' + label + ' ' + mode +
      '" data-line-case="' + index + '" data-value="' + key + '" aria-pressed="' + (row.caseMode === key) + '">' + example + '</button>').join('') +
      '</div></div>'
  }).join('')
}
function updateLineTypography(index, property, value) {
  const style = state.project.document.style
  const rows = [...(style.lineTypography || [])]
  rows[index] = { ...rows[index], [property]: value }
  if (value === undefined) delete rows[index][property]
  if (!Object.keys(rows[index]).length) rows[index] = null
  style.lineTypography = Array.from(rows, row => row || null)
  change()
  paintPlayback()
}
function renderEditTools(panel, cue, style) {
  const position = cue && cuePosition(cue)
  const templates = personalTemplates()
  const preset = styleById.get(style.preset)
  const box = preset?.group === 'Lyrics' ? style.box && style.overrides?.includes('box') : style.box
  const modes = [['original','As typed','Aa'],['lower','Lowercase','aa'],['upper','Uppercase','AA'],['title','Title case','Ab']]
  const selectedMode = style.caseMode || (style.uppercase ? 'upper' : style.preset ? '' : 'original')
  const scale = style.scale ?? 100
  const lines = [[0,'Automatic'],[1,'One line'],[2,'Two lines'],[3,'Three lines']]
  panel.innerHTML = [
    '<div class="edit-actions"><button type="button" class="button primary" id="save-personal-template">' + icon('copy') + ' Save as my template</button>' +
      (templates.length ? '<select id="personal-template" aria-label="My templates"><option value="">My templates</option>' + templates.map((item,i) => '<option value="' + i + '">' + esc(item.name) + '</option>').join('') + '</select>' : '') +
      '<button type="button" class="button secondary" id="reset-appearance">Reset appearance</button></div>',
    cue ? '<div class="field edit-text"><label for="cue-content">Caption text</label><textarea id="cue-content" rows="2">' + esc(cueText(cue)) + '</textarea></div>' :
      '<div class="blank">Select or add a caption to edit its text and position.</div>',
    cue ? '<div class="edit-position"><div class="edit-heading">Position</div><div class="edit-position-controls">' + ['x','y'].map(axis =>
      '<label><span>' + axis.toUpperCase() + '</span><input type="number" aria-label="' + axis.toUpperCase() + ' position (%)" min="0" max="100" step=".1" data-axis="' + axis + '" value="' + position[axis] + '"></label>').join('') +
      '<button type="button" class="button secondary" id="center-caption">' + icon('move') + ' Center</button><button class="link-button" id="apply-position">Apply to track</button>' +
      (position.x !== 50 || position.y !== 50 ? '<button class="link-button" id="reset-position">Reset position</button>' : '') + '</div></div>' : '',
    '<div class="field edit-scale"><label for="caption-scale">Scale <output id="scale-value">' + scale + '%</output></label><input type="range" id="caption-scale" aria-label="Caption scale" min="50" max="250" step="5" value="' + scale + '" data-style="scale"></div>',
    '<div class="field"><span>Font</span><div class="edit-font">' + fontPicker(style) +
      '<div class="case-choices" aria-label="Letter case">' + modes.map(([key,label,example]) => '<button type="button" aria-label="' + label +
      '" title="' + label + '" data-case="' + key + '" aria-pressed="' + (selectedMode === key) + '">' + example + '</button>').join('') + '</div></div></div>',
    '<div class="line-font-controls">' + lineFontControls(style, modes) + '</div>',
    '<label class="font-upload font-file-card"><span class="font-file-icon" aria-hidden="true">'+icon('type')+'</span><span class="font-file-copy"><strong>'+
      (projectFonts(style).length ? projectFonts(style).length+' project fonts' : 'Add your fonts')+'</strong><small>TTF, OTF, WOFF or WOFF2 · Up to 1 MB each</small></span>'+
      '<span class="font-file-cta">Add fonts</span><input aria-label="Upload fonts" id="upload-caption-font" type="file" multiple accept=".ttf,.otf,.woff,.woff2"></label>',
    cue ? '<div class="cue-template-shortcut"><strong>Caption template</strong><button class="button secondary" type="button" id="edit-cue-template">'+
      esc(cue.template ? styleById.get(cue.template).label : 'Choose for this caption')+'</button></div>' : '',
    '<div class="field"><label for="line-layout">Lines</label><select id="line-layout" data-style="lines">' + lines.map(([value,label]) => '<option value="' + value + '"' +
      ((style.lines || 0) === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></div>',
    '<div class="field edit-colors"><span>Colors</span><div class="colors">' + [['color','Text'],['highlight','Highlight'],['backdrop','Box']].map(([key,label]) =>
      '<label><input type="color" aria-label="' + label + ' color" data-style="' + key + '" value="' + style[key] + '"><span>' + label + '</span></label>').join('') + '</div><div class="swatches" aria-label="Text color swatches">' +
      palette.map(([name,color]) => '<button type="button" title="' + name + '" aria-label="' + name + ' text color" style="--swatch:' + color + '" data-swatch="' + color + '" aria-pressed="' + (style.color.toLowerCase() === color) + '"></button>').join('') + '</div></div>',
    '<div class="toggles">' + [['bold','Bold'],['outline','Outline'],['box','Box'],['hidden','Hide captions']].map(([key,label]) => '<label><input type="checkbox" data-style="' + key + '"' + ((key === 'box' ? box : style[key]) ? ' checked' : '') + '><span>' + label + '</span></label>').join('') + '</div>',
    cue ? '<details class="word-edit"><summary>Word highlights, timing &amp; tools</summary><div class="field"><span>Highlight words</span><div class="words">' +
      cue.words.map((word,index) => word.text === '\n' ? '' : '<button type="button" class="word ' + (word.marked ? 'marked' : '') + '" data-word="' + index + '" aria-pressed="' + word.marked + '">' + esc(word.text) + '</button>').join('') +
      '</div></div><div class="field"><label for="word-color-choice">Individual word color</label><div class="pair word-color-row"><select id="word-color-choice">' +
      cue.words.map((word,index) => word.text === '\n' ? '' : '<option value="' + index + '">' + esc(word.text) + '</option>').join('') +
      '</select><input id="word-color" type="color" aria-label="Individual word color"></div><button class="link-button" id="reset-word-color">Reset word color</button></div>' +
      '<div class="pair"><div class="field"><label for="cue-start">Start (seconds)</label><input type="number" id="cue-start" min="0" step=".01" value="' + cue.start / 1000 +
      '"></div><div class="field"><label for="cue-end">End (seconds)</label><input type="number" id="cue-end" min="0" step=".01" value="' + cue.end / 1000 + '"></div></div>' +
      '<div class="text-actions"><button class="button secondary" id="replace">' + icon('search') + ' Find &amp; replace</button><button class="icon danger" id="delete-cue" title="Delete caption" aria-label="Delete caption">' + icon('trash-2') + '</button></div></details>' : '',
  ].join('')
  if (cue) updateWordColor()
}

function renderInspector() {
  const cue = selected()
  const style = state.project.document.style
  const view = state.view
  if (view !== 'transition') transitions.stopPreview()
  const editing = view === 'text'
  $('workspace-heading').textContent = {
    text:'Customize', transcript:'Transcript', templates:'Templates', 'my-templates':'My Templates',
    transition:'Transitions', 'sound-effects':'Sound Effects', backdrop:'Background', effects:'Effects', overlays:'Overlays',thumbnail:'Thumbnail',
  }[view]
  $('current-style').textContent = style.hidden ? 'Captions hidden' : style.referenceName || styleById.get(style.preset || 'clean').label
  document.querySelectorAll('.workspace-tabs [data-view]').forEach(button => {
    const active = button.dataset.view === view
    button.classList.toggle('active', active)
    button.setAttribute('aria-pressed', active)
  })
  const templates = view === 'templates' || view === 'my-templates'
  $('template-panel').hidden = !templates
  $('transcript').hidden = view !== 'transcript'
  const panel = $('inspector-content')
  panel.hidden = templates || view === 'transcript'
  panel.parentElement.classList.toggle('editing-workspace', editing)
  if (templates) { renderTemplates(); return }
  cancelCardAnimation()
  if (view === 'transcript') return
  if (view === 'effects') { effects.renderPanel(); return }
  overlays.paint()
  if (view === 'overlays') { overlays.renderPanel(); return }
  if (view === 'transition') { transitions.render(); return }
  if (view === 'sound-effects') { captionSounds.renderEffects(); return }
  if (view === 'thumbnail') { thumbnail.renderPanel(); return }
  if (view === 'backdrop') { backgrounds.render(); return }

  renderEditTools(panel, cue, style)
}
function updateWordColor() {
  const cue = selected()
  const style = state.project.document.style
  const word = cue?.words[Number($('word-color-choice')?.value)]
  if (word) $('word-color').value = word.color || (word.marked ? style.highlight : style.color)
}
one('.workspace-tabs').onclick = event => {
  const button = event.target.closest('[data-view]')
  if (!button) return
  if (state.view !== button.dataset.view && ['templates','my-templates'].includes(button.dataset.view)) $('style-search').value=''
  state.view = button.dataset.view
  if (state.view === 'text') {
    const active = track().cues.find(cue => state.playingMs >= cue.start && state.playingMs < cue.end)
    if (active) state.cueId = active.id
    else if (selected() && video.paused) seek(previewTime(selected()))
    renderCues()
  }
  renderInspector()
}
$('inspector-content').addEventListener('input', event => {
  const input = event.target
  const key = input.dataset.style
  if (!key) return
  const style = state.project.document.style
  if (key === 'lines' && input.value === '0') delete style.lines
  else style[key] = key === 'lines' || input.type === 'range' ? Number(input.value) : input.type === 'checkbox' ? input.checked : input.value
  if ((style.preset || style.referenceDesign) && Object.hasOwn(defaultStyle, key)) style.overrides = [...new Set([...(style.overrides || []), key])]
  if (key === 'hidden') $('current-style').textContent = style.hidden ? 'Captions hidden' : style.referenceName || styleById.get(style.preset || 'clean').label
  if (key === 'scale') $('scale-value').textContent = input.value + '%'
  if (key === 'color') document.querySelectorAll('[data-swatch]').forEach(button => button.setAttribute('aria-pressed', button.dataset.swatch === input.value))
  change()
  paintPlayback()
})
$('inspector-content').addEventListener('toggle', event => {
  const picker = event.target
  if (!picker.matches?.('.font-picker') || !picker.open) return
  for (const other of picker.parentElement.closest('.inspector-content').querySelectorAll('.font-picker[open]')) {
    if (other!==picker) other.open=false
  }
  const faces = [...typefaces.map(name=>fontChoice(name)), ...projectFonts(state.project.document.style).map(uploadedFontChoice)]
  void import('./animated-preview.tsx').then(module=>module.loadFontPickerFaces(faces)).catch(()=>{})
}, true)
$('inspector-content').addEventListener('click', event => {
  if (event.target.id==='edit-cue-template' && selected() && !locked()) {
    state.perCaption=true
    state.view='templates'
    renderInspector()
    return
  }
  const choice = event.target.closest('[data-font-choice]')
  if (!choice || locked()) return
  const picker = choice.closest('[data-font-picker]').dataset.fontPicker
  const value = choice.dataset.fontChoice
  const style = state.project.document.style
  const local = value.startsWith('local:')
  const uploadedFontId = local ? value.slice(6) : undefined
  if (picker === 'base') {
    style.useUploadedFont = local
    style.uploadedFontId = uploadedFontId
    if (!local && value) style.font = value
    if (style.preset || style.referenceDesign) style.overrides = [...new Set((style.overrides || []).filter(key=>key!=='font').concat(!local && value ? ['font'] : []))]
    change()
    paintPlayback()
  } else {
    updateLineTypography(Number(picker),'font',local ? undefined : value || undefined)
    updateLineTypography(Number(picker),'useUploadedFont',local || undefined)
    updateLineTypography(Number(picker),'uploadedFontId',uploadedFontId)
  }
  renderInspector()
  $('inspector-content').querySelector('[data-font-picker="' + picker + '"] summary')?.focus()
})
$('inspector-content').addEventListener('change',async event => {
  if (event.target.id!=='upload-caption-font' || !event.target.files[0] || locked()) return
  const style = state.project.document.style
  try {
    const uploaded = await Promise.all([...event.target.files].map(localFont))
    if (style!==state.project.document.style || locked()) return
    const library=[...(style.uploadedFonts ?? [])]
    let font
    for (const item of uploaded) {
      font=[...library,...(style.uploadedFont?[style.uploadedFont]:[])].find(existing=>existing.data===item.data) ?? item
      if (font===item) library.push(item)
    }
    if (!styleSchema.safeParse({...style,uploadedFonts:library}).success) throw new Error('The project font library can hold 12 fonts and up to 2.6 MB of new font files.')
    style.uploadedFonts = library
    style.uploadedFontId = font.id
    style.useUploadedFont = true
    change()
    paintPlayback()
    renderInspector()
  } catch (error) { notice(error.message) }
})
$('inspector-content').addEventListener('click', event => {
  const button = event.target.closest('[data-line-size],[data-line-case]')
  if (!button) return
  const index = Number(button.dataset.lineSize ?? button.dataset.lineCase)
  const row = state.project.document.style.lineTypography?.[index]
  if (button.dataset.lineSize !== undefined) {
    const scale = clamp((row?.scale ?? 100) + Number(button.dataset.step), 50, 200)
    updateLineTypography(index, 'scale', scale === 100 ? undefined : scale)
    button.parentElement.querySelector('output').textContent = scale + '%'
  } else {
    const mode = row?.caseMode === button.dataset.value ? undefined : button.dataset.value
    updateLineTypography(index, 'caseMode', mode)
    for (const option of button.parentElement.children) option.setAttribute('aria-pressed', option.dataset.value === mode)
  }
})
$('inspector-content').addEventListener('change', event => {
  const control = event.target
  if (control.id === 'personal-template' && control.value !== '') {
    if (!locked()) applyPersonalTemplate(personalTemplates()[Number(control.value)])
    return
  }
  const cue = selected()
  if (!cue) return
  if (control.dataset.axis) {
    const axis = control.dataset.axis
    if (control.value === '') { control.value = cuePosition(cue)[axis]; return }
    Object.assign(cue, cuePosition(cue), { [axis]: clamp(Number(control.value), 0, 100), positionOverride: true })
    control.value = cue[axis]
  } else if (control.id === 'cue-content') {
    const draft = { ...cue, words: wordsFromText(control.value, cue.words) }
    if (!cueSchema.safeParse(draft).success) { control.value = cueText(cue); notice('Enter a caption between 1 and 120 words.'); return }
    cue.words = draft.words
  } else if (['cue-start', 'cue-end'].includes(control.id)) {
    const key = control.id.slice(4)
    const value = Math.round(Number(control.value) * 1000)
    if (!control.value || !cueSchema.safeParse({ ...cue, [key]: value }).success || (state.project.hasMedia && value > state.project.durationMs)) {
      control.value = cue[key] / 1000
      notice('Set valid cue times within the video.')
      return
    }
    cue[key] = value
    seek(cue.start)
  } else if (control.id === 'word-color-choice') {
    updateWordColor()
    return
  } else if (control.id === 'word-color') {
    cue.words[Number($('word-color-choice').value)].color = control.value
  } else return
  change()
  renderCues()
  if (control.id === 'cue-content') renderInspector()
  paintPlayback()
})
function centerCaption(cue) {
  const position = cuePosition(cue)
  const viewport = frame.getBoundingClientRect()
  const rendered = animatedLayer.hidden || animatedLayer.dataset.cue !== cue.id ? [] :
    [...animatedLayer.querySelectorAll('[data-caption-page] text')].map(text => text.getBoundingClientRect()).filter(rect => rect.width && rect.height)
  const centered = {x:50, y:50}
  if (rendered.length && viewport.width && viewport.height) {
    for (const [axis, start, end, length] of [['x','left','right','width'],['y','top','bottom','height']]) {
      const mid = (Math.min(...rendered.map(rect => rect[start])) + Math.max(...rendered.map(rect => rect[end]))) / 2
      centered[axis] = Math.round(clamp(position[axis] + (50 - 100 * (mid - viewport[start]) / viewport[length]), 0, 100) * 10) / 10
    }
  }
  Object.assign(cue, centered, {positionOverride:true})
}
$('inspector-content').onclick = event => {
  const button = event.target.closest('button')
  if (!button) return
  const cue = selected()
  const style = state.project.document.style
  if (button.id === 'save-personal-template') {
    showDialog('Save as my template', field('Template name', 'name', 'text', 'required maxlength="40"') + '<p>Saved in this browser.</p>', 'Save template', form => {
      const name = String(form.get('name')).trim()
      if (!name) throw new Error('Enter a template name.')
      savePersonalTemplate({name,style:{...style,hidden:false}})
      renderInspector()
      notice(name + ' saved to My templates.')
    })
    return
  } else if (button.id === 'reset-appearance') {
    state.project.document.style = {...structuredClone(styleById.get(style.preset || 'clean').style),uploadedFont:style.uploadedFont,uploadedFonts:style.uploadedFonts}
  } else if (button.id === 'center-caption' && cue) {
    video.pause()
    centerCaption(cue)
  } else if (button.dataset.case) {
    style.caseMode = button.dataset.case
    document.querySelectorAll('[data-case]').forEach(choice => choice.setAttribute('aria-pressed', choice === button))
    change()
    paintPlayback()
    return
  } else if (button.dataset.swatch) {
    const picker = $('inspector-content').querySelector('[data-style="color"]')
    picker.value = button.dataset.swatch
    picker.dispatchEvent(new Event('input', {bubbles:true}))
    return
  } else if (button.dataset.word !== undefined && cue) {
    const word = cue.words[Number(button.dataset.word)]
    word.marked = !word.marked
    button.classList.toggle('marked', word.marked)
    button.setAttribute('aria-pressed', word.marked)
    updateWordColor()
    change()
    paintPlayback()
    return
  } else if (button.id === 'reset-word-color' && cue) {
    delete cue.words[Number($('word-color-choice').value)].color
    updateWordColor()
    change()
    paintPlayback()
    return
  } else if (button.id === 'apply-position' && cue) {
    const position = cuePosition(cue)
    track().cues.forEach(item => Object.assign(item, position, { positionOverride: true }))
    notice('Position applied to this track.')
  } else if (button.id === 'reset-position' && cue) {
    cue.positionOverride = false
  } else if (button.id === 'delete-cue' && cue) {
    track().cues = track().cues.filter(item => item.id !== cue.id)
    state.cueId = ordered(track().cues)[0]?.id
  } else if (button.id === 'replace') {
    showReplace()
    return
  } else return
  change()
  renderCues()
  renderInspector()
  paintPlayback()
}
$('add-cue').onclick = () => {
  if (track().cues.length >= 1500) return notice('This track already has 1,500 captions.')
  const start = state.project.hasMedia ? Math.min(state.playingMs, Math.max(0, state.project.durationMs - 100)) : state.playingMs
  const end = state.project.hasMedia ? Math.min(state.project.durationMs, start + 2000) : start + 2000
  const cue = makeCue('New caption', start, end)
  track().cues.push(cue)
  change()
  chooseCue(cue.id, true)
  $('cue-content').focus()
  $('cue-content').select()
}
let reelCleanup
function showDialog(title, content, action, handler) {
  reelCleanup?.()
  reelCleanup = undefined
  delete dialog.dataset.mode
  $('dialog-title').textContent = title
  $('dialog-content').innerHTML = content
  $('dialog-error').textContent = ''
  $('dialog-actions').innerHTML = '<button type="button" class="button secondary" id="cancel-dialog">Cancel</button>' +
    (action ? '<button type="submit" class="button primary">' + esc(action) + '</button>' : '')
  $('cancel-dialog').onclick = () => dialog.close()
  $('dialog-form').onsubmit = async event => {
    event.preventDefault()
    if (!handler) return
    const submitter = event.submitter
    if (submitter?.disabled) return
    if (submitter) submitter.disabled = true
    $('dialog-error').textContent = ''
    try {
      const result = await handler(new FormData(event.target), submitter)
      if (result !== false) dialog.close()
    } catch (error) {
      $('dialog-error').textContent = error.message
      if (error.status===402) {
        const link=document.createElement('a')
        link.href='/billing'
        link.textContent='Get credits'
        $('dialog-error').append(' ',link)
      }
    } finally {
      if (submitter) submitter.disabled = false
    }
  }
  if (!dialog.open) dialog.showModal()
}
$('close-dialog').onclick = () => dialog.close()
dialog.addEventListener('close', () => {
  reelCleanup?.()
  reelCleanup = undefined
})
const field = (label, name, type = 'text', extra = '') => '<div class="field"><label for="field-' + name + '">' + label + '</label><input id="field-' + name + '" name="' + name + '" type="' + type + '" ' + extra + '></div>'
const dialogButton = (id, glyph, label, sub = '') => '<button type="button" class="dialog-option" id="' + id + '"><span class="option-icon">' + icon(glyph) + '</span><span><strong>' + esc(label) + '</strong>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + icon('chevron-right') + '</button>'
function showReplace() {
  showDialog('Find and replace', field('Find', 'find', 'text', 'required maxlength="200"') + field('Replace with', 'replacement', 'text', 'maxlength="200"') +
    '<label class="inline-check"><input type="checkbox" name="case"> Match case</label>', 'Replace in track', form => {
    const query = form.get('find')
    const search = new RegExp(query.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&'), form.has('case') ? 'gu' : 'giu')
    let changes = 0
    const cues = track().cues.map(cue => {
      const text = cueText(cue)
      const newText = text.replace(search, () => { changes++; return form.get('replacement') })
      if (text === newText) return cue
      const next = { ...cue, words: wordsFromText(newText, cue.words) }
      if (!cueSchema.safeParse(next).success) throw new Error('The replacement would leave a caption empty or too long.')
      return next
    })
    if (!changes) throw new Error('No matching text was found.')
    track().cues = cues
    change()
    render()
    notice(changes + (changes === 1 ? ' replacement made.' : ' replacements made.'))
  })
}
$('rename').onclick = () => showDialog('Rename project', field('Project name', 'title', 'text', 'required maxlength="100" value="' + esc(state.project.title) + '"'), 'Rename', form => {
  const title = form.get('title').trim()
  if (!title) throw new Error('Enter a project name.')
  state.project.title = title
  $('project-name').textContent = title
  change()
})
$('track-tools').onclick = () => {
  const options = dialogButton('import-srt', 'import', 'Import SRT', 'Load captions into a new track') +
    (state.trackId === 'original' ? '' : dialogButton('remove-track', 'trash-2', 'Remove selected track'))
  showDialog('Track tools', options)
  $('import-srt').onclick = () => { dialog.close(); $('srt-file').click() }
  if ($('remove-track')) $('remove-track').onclick = () => showDialog('Remove this track?', '<p>' + esc(track().label) + ' and its captions will be removed from this project.</p>', 'Remove track', () => {
    state.project.document.tracks = state.project.document.tracks.filter(item => item.id !== state.trackId)
    state.trackId = state.project.document.tracks[0].id
    state.cueId = track().cues[0]?.id
    change()
    render()
  })
}
$('srt-file').onchange = async event => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file || locked()) return
  try {
    if (file.size > 1024 * 1024) throw new Error('Use a TXT or SRT file under 1 MB.')
    if (state.project.document.tracks.length >= 12) throw new Error('Remove a track before importing another.')
    const active = state.project.document
    const content = await file.text()
    if (state.project.document !== active || locked()) return
    const plain = /\.txt$/i.test(file.name)
    const lines = plain ? content.trim().split(/\r?\n/).flatMap(line=>line.trim().match(/\S+(?:\s+\S+){0,9}/g) || []) : []
    if (lines.length > 1500 || (plain && state.project.hasMedia && lines.length > state.project.durationMs)) throw new Error('This text is too long for one subtitle track.')
    const span = state.project.hasMedia ? state.project.durationMs : lines.length * 2400
    const cues = plain ? lines.map((line,index)=>makeCue(line,Math.floor(index*span/lines.length),Math.floor((index+1)*span/lines.length))) : fromSrt(content)
    if (!cues.length || cues.some(cue=>!cueSchema.safeParse(cue).success)) throw new Error('Choose a TXT or SRT file with valid caption text.')
    if (cues.length > 1500) throw new Error('Import up to 1,500 captions per track.')
    if (state.project.hasMedia && cues.some(cue => cue.end > state.project.durationMs)) throw new Error('The subtitles extend beyond the end of this video.')
    const item = { id: crypto.randomUUID(), label: file.name.replace(/\.(srt|txt)$/i, '').slice(0, 100) || 'Imported captions', cues }
    state.project.document.tracks.push(item)
    state.trackId = item.id
    change()
    chooseCue(ordered(item.cues)[0]?.id, true)
    render()
    notice('Subtitle track imported.')
  } catch (error) { notice(error.message) }
}

async function signOut() {
  await save()
  await api('/api/auth/sign-out', 'POST', {})
  state.user = null
}

function showAccount(_create = false, _after, { projectLink = false, draft } = {}) {
  if (state.user) {
    showDialog('Account', '<p>Signed in as <strong>' + esc(state.user.name) + '</strong></p><p>' + esc(state.user.email) +
      '</p><p><a href="/billing">Credit balance and top-ups</a></p>', 'Sign out', async () => {
      await signOut()
      openWorkspace()
    })
    return
  }
  showDialog(projectLink ? 'Sign in to open project' : 'Sign in', '<p>Continue with your Google account.</p>', 'Continue with Google', async () => {
    let callback = projectLink ? location.pathname + location.search + location.hash : '/projects'
    if (draft?.file) {
      const key=await stageReel(draft.file)
      const {title,language,target,custom,preset}=draft
      sessionStorage.setItem('captainhub-reel-'+key,JSON.stringify({title,language,target,custom,preset}))
      callback='/studio?reel='+encodeURIComponent(key)
    }
    await googleSignIn(callback)
    return false
  })
}
$('account').onclick = () => {
  const id = linkedProjectId()
  if (!state.project.id && id) void openLinkedProject(id).catch(error => notice(error.message))
  else showAccount()
}
async function openProject(id) {
  await save()
  const url = '/api/projects/' + id
  const jobs = await api(url + '/jobs')
  const project = await api(url)
  const generated = jobs.find(item => item.type === 'transcribe' && item.state === 'done')
  setProject(project, generated?.trackId)
  const pending = jobs.find(item => item.type !== 'foreground' && ['queued', 'running'].includes(item.state))
  if (pending) void monitor(pending)
  else showRecent(jobs)
}
async function openLinkedProject(id) {
  if (state.user) {
    try {
      await openProject(id)
      dialog.close()
      return
    } catch (error) {
      if (error.status === 404) {
        showDialog('Project unavailable', '<p>This project may have been deleted or belong to another account.</p>', 'Switch account', async () => {
          await signOut()
          render()
          await openLinkedProject(id)
          return false
        })
        return
      }
      if (error.status !== 401) throw error
      state.user = null
      render()
    }
  }
  showAccount(false, () => openLinkedProject(id), { projectLink: true })
}
function showNewProject() {
  showDialog('New project', field('Project name', 'title', 'text', 'required maxlength="100" value="Untitled video"'), 'Create project', async form => {
    await save()
    const project = await api('/api/projects', 'POST', { title: form.get('title') })
    $('job-status').textContent = ''
    setProject(project)
  })
}
async function showProjects() {
  if (!state.user) return showAccount(false, showProjects)
  await save()
  location.assign('/projects')
}
$('projects').onclick = () => showProjects().catch(error => notice(error.message))
function languageFields(draft = {}) {
  const options = (choices, current) => choices.map(([value,label]) => '<option value="' + esc(value) + '"' + (value === (current || '') ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
  return '<div class="reel-languages"><div class="field"><label for="speech-language">Spoken audio</label><select id="speech-language" name="language">' +
    options(sourceLanguages.filter(([,code]) => state.config?.captions !== 'local' || code.length !== 3).map(([label,code]) => [code,label]), draft.language) + '</select></div><div class="field"><label for="caption-language">Caption language</label><select id="caption-language" name="target">' +
    options([['','Same as the audio'], ...languages.filter(([name]) => state.config?.captions !== 'local' || offlineRomanization.has(romanizedAudio[name]))
      .map(([name]) => [name, name === 'Tenglish' ? 'Tenglish (romanized Telugu)' : name]),
      ...(state.config?.captions === 'local' ? [] : [['custom','Other language or style']])], draft.target) +
    '</select></div></div><div id="custom-reel-language"' + (draft.target === 'custom' ? '' : ' hidden') + '>' +
    field('Language or style', 'custom', 'text', 'maxlength="80" value="' + esc(draft.custom || '') + '" placeholder="e.g. Italian with English tech terms"') + '</div>'
}
function captionHelp() {
  if (state.config?.captions === 'cloud') return 'Generating captions sends the audio to OpenAI.'
  if (state.config?.captions === 'local') return 'Audio is processed locally. For romanized captions, choose the matching spoken language.'
  return 'Caption generation needs an OpenAI key or a local Whisper model.'
}
function matchesLocalLanguage(language, target) {
  return state.config?.captions !== 'local' || !target ||
    (offlineRomanization.has(romanizedAudio[target]) && (!language || romanizedAudio[target] === language))
}
function bindLanguageFields(onChange = () => {}) {
  const target = $('caption-language')
  const toggle = () => {
    const custom = target.value === 'custom'
    $('custom-reel-language').hidden = !custom
    onChange()
  }
  target.onchange = toggle
  $('speech-language').onchange = onChange
  toggle()
}
function languageOptions(form) {
  let language = form.get('language') || undefined
  const expected = form.get('target')
  const target = expected === 'custom' ? String(form.get('custom') || '').trim() : expected
  if (!language && expected !== 'custom' && Object.hasOwn(romanizedAudio, target)) language = romanizedAudio[target]
  if (expected === 'custom' && target.length < 2) throw new Error('Enter the caption language or style.')
  const spoken = sourceLanguages.find(([,code]) => code === language)?.[0]
  if (!matchesLocalLanguage(language, target)) throw new Error('Choose the matching spoken language for romanized captions.')
  return { language, target: target === spoken ? undefined : target || undefined }
}
async function showReel(draft = {}) {
  await configReady
  const existing = draft.projectId && state.project.id === draft.projectId
  const canGenerate = Boolean(state.config?.captions)
  const preset = !draft.projectId && styleById.get(draft.preset || (!state.project.id && state.project.document.style.preset))
  if (preset) draft.preset = preset.id
  const title = draft.title ?? (existing ? state.project.title : '')
  showDialog('Create a captioned reel',
    '<div class="reel-drop" id="reel-drop"><video class="reel-video" id="reel-video" controls playsinline preload="metadata" hidden></video><button class="icon reel-remove" id="reel-remove" type="button" aria-label="Remove selected video" hidden>' + icon('x') +
    '</button><div class="reel-drop-actions" id="reel-choose-panel"><button class="button secondary" type="button" id="reel-choose">' + icon('upload') + ' Choose or drop a video</button><small>MP4, MOV, WebM or MKV · Up to ' + (state.config?.maxUploadMb || 150) + ' MB</small></div></div>' +
    '<div id="reel-file-name" class="reel-file-name"></div>' + field('Project name','title','text','maxlength="100" value="' + esc(title) + '" placeholder="Use the video filename"') +
    languageFields(draft) + (preset ? '<p class="reel-help">Template · <strong>' + esc(preset.label) + '</strong></p>' : '') +
    '<p class="reel-help">' + captionHelp() + '</p><p class="credit-warning">Generation uses 2 credits per video minute, or 3 with translation. Minutes round up.</p>', 'Upload & generate captions', async (form, button) => {
      if (!draft.file && !draft.uploaded) throw new Error('Choose a video first.')
      const generate = button?.id !== 'reel-upload-only'
      const options = generate ? languageOptions(form) : undefined
      draft.title = String(form.get('title')).trim() || draft.file?.name.replace(/\.[^.]+$/, '').slice(0,100) || 'Untitled reel'
      draft.language = form.get('language')
      draft.target = form.get('target')
      draft.custom = form.get('custom')
      if (!state.user) {
        showAccount(false, undefined, {draft})
        return false
      }
      state.uploading = true
      updateLock()
      $('dialog-form').setAttribute('aria-busy','true')
      syncButtons()
      for (const id of ['cancel-dialog','close-dialog','reel-choose','reel-remove']) $(id).disabled = true
      status('Preparing video…', 'clock')
      try {
        await save()
        if (!draft.projectId) {
          const project = await api('/api/projects', 'POST', {title:draft.title, preset:draft.preset})
          draft.projectId = project.id
        }
        let captionJob
        if (!draft.uploaded) {
          const body = new FormData()
          body.set('video', draft.file)
          if (options) body.set('captions', JSON.stringify(options))
          const { captionJob: job, ...uploaded } = await api('/api/projects/' + draft.projectId + '/media','POST',body)
          draft.uploaded = uploaded
          captionJob = job
        }
        $('job-status').textContent = ''
        state.view = 'templates'
        setProject(draft.uploaded)
        if (captionJob) void monitor(captionJob)
        else if (generate) await startJob('transcribe', options)
        else notice('Video ready to edit.')
        return true
      } finally {
        state.uploading = false
        updateLock()
        $('dialog-form').removeAttribute('aria-busy')
        for (const id of ['cancel-dialog','close-dialog','reel-choose','reel-remove']) $(id).disabled = false
        queueMicrotask(syncButtons)
      }
    })
  dialog.dataset.mode = 'reel'
  const generateButton = $('dialog-actions').querySelector('[type="submit"]')
  generateButton.id = 'reel-generate'
  generateButton.insertAdjacentHTML('afterend', '<button type="submit" class="button secondary" id="reel-upload-only">Upload only</button>')
  let previewUrl
  const preview = $('reel-video')
  function syncButtons() {
    if (!generateButton.isConnected) return
    const disabled = (!draft.file && !draft.uploaded) || state.uploading
    generateButton.disabled = disabled || !canGenerate || !matchesLocalLanguage($('speech-language').value, $('caption-language').value)
    $('reel-upload-only').disabled = disabled
    $('reel-generate').textContent = state.uploading ? 'Uploading video…' : 'Upload & generate captions'
  }
  function setFile(file) {
    if (state.uploading || draft.uploaded) return
    if (file && !/\.(mp4|mov|webm|mkv|m4v)$/i.test(file.name)) { $('dialog-error').textContent = 'Choose an MP4, MOV, WebM, MKV or M4V video.'; return }
    if (file && file.size > (state.config?.maxUploadMb || 150) * 1024 * 1024) { $('dialog-error').textContent = 'This video exceeds the upload limit.'; return }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    draft.file = file
    previewUrl = file && URL.createObjectURL(file)
    if (previewUrl) preview.src = previewUrl
    else { preview.removeAttribute('src'); preview.load() }
    preview.hidden = !file
    $('reel-remove').hidden = !file
    $('reel-choose-panel').hidden = Boolean(file)
    $('reel-file-name').textContent = file?.name || ''
    $('dialog-error').textContent = ''
    syncButtons()
  }
  $('reel-choose').onclick = () => $('file').click()
  $('reel-remove').onclick = () => setFile(undefined)
  const drop = $('reel-drop')
  drop.ondragover = event => { event.preventDefault(); if (!state.uploading) drop.classList.add('dragging') }
  drop.ondragleave = event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging') }
  drop.ondrop = event => { event.preventDefault(); drop.classList.remove('dragging'); if (event.dataTransfer.files[0]) setFile(event.dataTransfer.files[0]) }
  $('file').onchange = event => { if (event.target.files[0]) setFile(event.target.files[0]); event.target.value = '' }
  reelCleanup = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    preview.pause()
    $('file').onchange = null
  }
  bindLanguageFields(syncButtons)
  if (!draft.uploaded) setFile(draft.file)
  else syncButtons()
}
$('new-reel').onclick = () => showReel()
$('upload').onclick = () => showReel({projectId:state.project.id})
dialog.addEventListener('cancel', event => { if (state.uploading) event.preventDefault() })

function gate() {
  if (!state.user) { showAccount(true, showProjects); return false }
  if (!state.project.id) { showNewProject(); return false }
  return true
}
function showRecent(jobs) {
  const job = jobs.find(item => item.download)
  $('job-status').innerHTML = job ? '<span>' + icon('check') + ' Video export ready' + exportDuration(job) +
    '</span><a href="' + esc(job.download) + '">Download MP4</a>' : ''
}
function exportDuration(job) {
  const duration = Date.parse(job.finishedAt) - Date.parse(job.progress?.startedAt)
  return duration >= 0 ? ' · Rendered in ' + shortTime(duration) : ''
}
const exportStages = {
  source: 'Preparing video', foreground: 'Detecting the foreground', effects: 'Rendering video effects',
  captions: 'Rendering captions', encoding: 'Encoding MP4', audio: 'Mixing audio',thumbnail:'Adding thumbnail', storage: 'Saving video',
}
const cancellingExports = new Set()
function remainingTime(progress, now) {
  const age = now - progress?.estimatedAt
  if (!Number.isFinite(progress?.etaMs) || !Number.isFinite(age) || age > 30_000) return 'Estimating time remaining…'
  const remaining = Math.max(1000, progress.etaMs - Math.max(0, age))
  return 'About ' + shortTime(Math.ceil(remaining / 1000) * 1000) + ' left'
}
function exportProgress(job) {
  const queued = job.state === 'queued'
  const percent = queued ? 0 : job.progress?.percent ?? 0
  const label = queued ? 'Waiting in queue' : exportStages[job.progress?.stage] || 'Preparing export'
  const now = Date.now()
  const elapsed = Math.max(0, now - Date.parse((!queued && job.progress?.startedAt) || job.createdAt))
  const cancelling = cancellingExports.has(job.id)
  const time = Number.isFinite(elapsed) ? shortTime(elapsed) : '00:00'
  return '<div class="export-progress"><div class="export-progress-text"><span>' + label + '</span><strong>' + percent + '%</strong></div>' +
    '<progress max="100" value="' + percent + '" aria-label="Video export progress"></progress>' +
    '<div class="export-progress-footer"><span class="export-time">' +
    (queued ? 'In queue ' + time : 'Elapsed ' + time + ' · ' + remainingTime(job.progress, now)) + '</span>' +
    (job.cancel ? '<button type="button" class="button secondary export-cancel" data-cancel-export="' + esc(job.id) +
      '" data-cancel-url="' + esc(job.cancel) + '"' + (cancelling ? ' disabled' : '') + '>' +
      (cancelling ? 'Cancelling…' : 'Cancel export') + '</button>' : '') + '</div></div>'
}
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-cancel-export]')
  if (!button || cancellingExports.has(button.dataset.cancelExport)) return
  const id = button.dataset.cancelExport
  cancellingExports.add(id)
  button.disabled = true
  button.textContent = 'Cancelling…'
  try {
    await api(button.dataset.cancelUrl, 'POST')
  } catch (error) {
    notice(error.message)
  } finally {
    cancellingExports.delete(id)
    button.disabled = false
    button.textContent = 'Cancel export'
  }
})
const pendingExport = job => ['queued', 'running'].includes(job.state)
function exportRow(job) {
  const label = exportResolutions[job.resolution]?.label
  return '<article class="export-history-row" data-export-id="' + esc(job.id) + '"><div class="export-history-details"><strong>' +
    esc(job.title) + '</strong><small>' + esc(new Date(job.createdAt).toLocaleString()) + '</small>' +
    (pendingExport(job) ? exportProgress(job) : job.state === 'failed' ? '<small class="export-failure">' + esc(job.error || 'Export failed') + '</small>' :
      job.state === 'cancelled' ? '<small>Export cancelled</small>' :
      '<small>' + (label ? label + ' ' : '') + 'MP4 ready' + exportDuration(job) + '</small>') +
    '</div>' + (job.download ? '<a class="button secondary" href="' + esc(job.download) + '">' + icon('download') + ' Download MP4</a>' : '') + '</article>'
}
$('your-exports').onclick = showExports
async function showExports() {
  if (!state.user) { showAccount(false, showExports); return }
  showDialog('Your exports', '<div id="export-history" class="export-history"><p>Loading exports…</p></div>')
  $('cancel-dialog').textContent = 'Close'
  const list = $('export-history')
  const jobs = new Map()
  let next
  const isOpen = () => dialog.open && $('export-history') === list
  const renderPage = () => {
    list.innerHTML = [...jobs.values()].map(exportRow).join('') + (jobs.size ? '' : '<p>Completed video exports will appear here.</p>') +
      (next ? '<button type="button" class="button secondary" id="more-exports">Load more</button>' : '')
    const more = $('more-exports')
    if (more) more.onclick = async () => {
      more.disabled = true
      try { await loadPage(next) }
      catch (error) { if (isOpen()) $('dialog-error').textContent = error.message }
      finally { more.disabled = false }
    }
  }
  async function loadPage(after) {
    const page = await api('/api/exports' + (after ? '?after=' + encodeURIComponent(after) : ''))
    if (!isOpen()) return
    for (const job of page.exports) jobs.set(job.id, job)
    next = page.next
    renderPage()
  }
  async function refreshPending() {
    if (!isOpen() || ![...jobs.values()].some(pendingExport)) return
    try {
      const page = await api('/api/exports')
      if (!isOpen()) return
      for (const latest of page.exports) {
        const prior = jobs.get(latest.id)
        if (!prior || !pendingExport(prior)) continue
        jobs.set(latest.id, latest)
        const row = [...list.querySelectorAll('[data-export-id]')].find(item => item.dataset.exportId === latest.id)
        if (row) row.outerHTML = exportRow(latest)
      }
    } catch { /* Keep the last known status during a temporary fetch error. */ }
    if (isOpen()) setTimeout(refreshPending, 1500)
  }
  try {
    await loadPage()
    if (isOpen()) setTimeout(refreshPending, 1500)
  } catch (error) {
    if (isOpen()) list.textContent = error.message
  }
}
async function monitor(job) {
  state.job = job
  video.pause()
  updateLock()
  const labels = { transcribe: 'Generating captions', translate: 'Translating captions', export: 'Rendering video' }
  const label = job.regenerate ? 'Regenerating captions' : labels[job.type]
  $('job-status').innerHTML = job.type === 'export' ? exportProgress(job) : '<span>' + icon('clock') + ' ' + label + '…</span>'
  try {
    const url = apiRoot() + '/jobs/' + job.id
    let current = job
    while (['queued', 'running'].includes(current.state)) {
      await new Promise(resolve => setTimeout(resolve, 1500))
      current = await api(url)
      if (current.type === 'export' && pendingExport(current)) $('job-status').innerHTML = exportProgress(current)
    }
    if (current.state === 'failed') throw new Error(current.error || 'Processing failed.')
    if (current.state === 'cancelled') {
      $('job-status').textContent = 'Export cancelled'
      return
    }
    if (current.download) showRecent([current])
    else {
      setProject(await api(apiRoot()), current.trackId, { preserveMedia: true })
      if (selected()) seek(previewTime(selected()))
      showRecent(await api(apiRoot() + '/jobs'))
      notice(job.type === 'translate' ? 'Translation track ready.' : current.provider === 'local' ? 'Captions generated locally.' : 'Captions ready.')
    }
  } catch (error) {
    $('job-status').textContent = error.message
    notice(error.message)
  } finally {
    state.job = null
    updateLock()
  }
}
async function startJob(type, extra = {}) {
  await save()
  const job = await api(apiRoot() + '/jobs', 'POST', { type, revision: state.revision, trackId: state.trackId, ...extra })
  void monitor(job)
}
const sourceLanguages = [
  ['Auto-detect', ''], ['English', 'en'],
  ...regionalLanguages.map(([code, language]) => [language, code]),
  ['Spanish', 'es'], ['French', 'fr'], ['Arabic', 'ar'], ['German','de'], ['Japanese', 'ja'], ['Korean', 'ko'],
  ['Chinese', 'zh'], ['Portuguese', 'pt'],
]
$('generate').onclick = async () => {
  await configReady
  if (!state.project.id || !state.project.hasMedia) { showReel({projectId:state.project.id}); return }
  if (!gate()) return
  if (!state.config?.captions) return notice(captionHelp())
  const projectId = state.project.id
  const regenerate = hasCaptions()
  let draft
  if (regenerate) {
    try {
      const jobs = await api(apiRoot() + '/jobs')
      if (projectId !== state.project.id || locked()) return
      const job = jobs.find(job => job.type === 'transcribe' && job.state === 'done')
      if (job) {
        const isPreset = languages.some(([name]) => name === job.target)
        draft = { language: job.language, target: isPreset ? job.target : job.target && 'custom', custom: isPreset ? '' : job.target }
      }
    } catch (error) { return notice(error.message) }
  }
  const content = languageFields(draft) + '<p>' + captionHelp() + '</p><p class="credit-warning">Transcription costs 2 credits per video minute, or 3 with translation. Minutes round up.</p>' +
    (regenerate ? '<p>Replaces the Original track and the last generated track for the caption language you choose.</p>' : '')
  showDialog(regenerate ? 'Regenerate captions' : 'Generate captions', content, regenerate ? 'Regenerate' : 'Generate',
    form => startJob('transcribe', { ...languageOptions(form), regenerate }))
  bindLanguageFields()
}
$('translate').onclick = async () => {
  await configReady
  if (!gate()) return
  if (!track().cues.length) return notice('Add captions before translating.')
  if (state.config?.captions !== 'cloud') return notice('Translation between languages requires OpenAI to be configured.')
  const content = '<div class="field"><label for="target-language">Target language</label><select id="target-language" name="target">' +
    languages.map(([name]) => '<option>' + esc(name) + '</option>').join('') +
    '<option value="custom">Other language or style</option></select></div>' +
    '<div id="custom-target" hidden>' + field('Language or code-mixed style', 'custom', 'text', 'maxlength="80" placeholder="e.g. French with English tech terms"') + '</div>' +
    '<p class="credit-warning">Translate into a new timed track for '+jobCredits('translate',state.project.durationMs)+' credits.</p>'
  showDialog('Translate captions', content, 'Translate', form => startJob('translate', { target: form.get('target') === 'custom' ? form.get('custom') : form.get('target') }))
  $('target-language').onchange = event => {
    $('custom-target').hidden = event.target.value !== 'custom'
    $('field-custom').required = !($('custom-target').hidden)
  }
}
function downloadSrt() {
  const link = document.createElement('a')
  const local = !state.project.id
  link.href = local ? URL.createObjectURL(new Blob([toSrt(track().cues)], { type: 'text/plain;charset=utf-8' })) : apiRoot() + '/srt?track=' + encodeURIComponent(state.trackId)
  link.download = 'captions.srt'
  link.click()
  if (local) setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
$('export').onclick = () => {
  if (!track().cues.length && !hasCanvasArtwork(state.project.document.canvas) && !state.project.document.videoEffects?.length) return notice('Add captions, artwork, or a video effect before exporting.')
  const options = Object.entries(exportResolutions).map(([id, { label }]) =>
    '<option value="' + id + '"' + (id === defaultExportResolution ? ' selected' : '') + '>' +
    (id === '1440p' ? '2K (1440p)' : label) + ' · '+jobCredits('export',state.project.durationMs,{resolution:id})+' credits</option>').join('')
  showDialog('Export', '<div class="field"><label for="export-resolution">MP4 resolution</label>' +
    '<select id="export-resolution" name="resolution">' + options + '</select></div>' +
    (state.config?.fastExport ? '<div class="field"><label for="export-mode">Render mode</label><select id="export-mode" name="renderMode"><option value="styled">Full style</option><option value="fast">Fast subtitles</option></select></div>' : '') +
    '<p class="credit-warning">MP4 export uses the credits shown above. SRT download is free.</p><p id="export-mode-help">Includes video effects, animated captions, backgrounds, overlays, timeline sounds, and the end thumbnail.</p>' +
    dialogButton('export-srt', 'file-text', 'Subtitle file', 'SRT with text and timing'), 'Export MP4', async form => {
    if (!gate()) return false
    if (!state.project.hasMedia) throw new Error('Upload a video to export an MP4.')
    await startJob('export', { resolution: form.get('resolution'),renderMode:form.get('renderMode') || undefined })
  })
  if ($('export-mode')) $('export-mode').onchange=event=>{
    $('export-mode-help').textContent=event.target.value==='fast'
      ? 'Includes video effects, static captions, timeline sounds, and the end thumbnail. For animated captions, behind-person text, overlays, and backgrounds, choose Full style.'
      : 'Includes video effects, animated captions, backgrounds, overlays, timeline sounds, and the end thumbnail.'
  }
  $('export-srt').onclick = async () => {
    try { await save(); downloadSrt(); dialog.close() }
    catch (error) { $('dialog-error').textContent = error.message }
  }
}
const initialProject = linkedProjectId()
const entry = new URLSearchParams(location.search)
openWorkspace({ preserveUrl: Boolean(initialProject) })
const configReady = api('/api/config').then(config => { state.config = config }).catch(() => {})
api('/api/auth/get-session').then(async session => {
  state.user = session?.user || null
  render()
  if (initialProject && linkedProjectId() === initialProject) await openLinkedProject(initialProject)
  if (initialProject) return
  const pendingReel = entry.get('reel')
  const template = entry.get('template')
  if (pendingReel) {
    const file = await takeStagedReel(pendingReel).catch(() => undefined)
    let details={}
    const draftKey='captainhub-reel-'+pendingReel
    try {details=JSON.parse(sessionStorage.getItem(draftKey)||'{}');sessionStorage.removeItem(draftKey)} catch {}
    await showReel({ ...details, file })
  } else if (entry.get('action') === 'reel') {
    await showReel()
  } else if (entry.get('action') === 'account') {
    if (state.user) await showProjects()
    else showAccount(false, showProjects)
  } else if (entry.get('action') === 'templates' || (template && styleById.has(template))) {
    state.view = 'templates'
    renderInspector()
    if (template && styleById.has(template)) {
      applyPreset(template)
      await showReel({ preset:template })
    }
  }
  if ((entry.has('action') || template || pendingReel) && !state.project.id) history.replaceState(null, '', '/studio')
}).catch(error => notice(error.message))




