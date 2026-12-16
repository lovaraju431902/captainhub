import {defaultTransition} from '../shared/caption-transitions.mjs'
import {activeBackgroundEffects} from '../shared/background-effects.mjs'
import {reelTransitionFor} from '../shared/reel-transitions.mjs'
import '../landing/theme.css'
import './style.css'
import './workspace.css'
import './demo-footage.css'
import './editor-shell.css'
import { demoCaptionRows, demoCaptionTime, demoDuration, demoPoster, mountDemoFootage } from './demo-footage.mjs'
import { observePreview } from './visible-previews.mjs'
import { setupBackgroundPanel } from './background-panel.mjs'
import { setupTimedOverlays } from './timed-overlays.mjs'
import { setupThumbnail } from './thumbnail.mjs'
import { setupTimelineMedia } from './timeline-media.mjs'
import { localFont, localImage } from './local-media.mjs'
import { clipSlot } from './timeline-clips.mjs'
import { hasCanvasArtwork, isRaster } from '../shared/canvas-backgrounds.mjs'
import { fontChoice, projectFont, projectFonts, teluguFontFiles, uploadedFontChoice } from '../shared/fonts.mjs'
import { cueSchema, cueText, defaultStyle, fromSrt, languages, makeCue, offlineRomanization, ordered, romanizedAudio, styleSchema, toSrt, toVtt, typefaces, wordsFromText } from '../shared/captions.mjs'
import { captionCase, captionSize, captionWords, captionStyleFor, catalog, compositionFor, cuePosition, timedWords, trackUsesForeground, usesAnimatedStyle, usesForeground } from '../shared/styles.mjs'
import { icons } from './icons.mjs'
import { foregroundPreview } from './foreground.mjs'
import { setupVideoEffects } from './video-effects.mjs'
import { setupCaptionTransitions } from './caption-transitions.mjs'
import { regionalFamily, regionalLanguages, regionalPresets, regionalSample } from '../shared/regional.mjs'
import { hasMotion } from '../shared/caption-transitions.mjs'
import { projectIdFromLocation, projectPagePath } from '../shared/project-route.mjs'
import { stageReel, takeStagedReel } from '../shared/reel-handoff.mjs'
import { googleReturnPath, googleSignIn } from './google-sign-in.mjs'
import templateArtBounds from './template-art-bounds.json'
import { captionRenderFps } from '../shared/caption-settle.mjs'
import { setupCaptionSounds } from './caption-sounds.mjs'
import { audioChannels, audioGain } from '../shared/audio-mix.mjs'
import { audioControl, paintAudioControl } from './audio-controls.mjs'
import {voiceEffects} from '../shared/voice-effects.mjs'
import {voicePreview} from './voice-preview.mjs'
import { defaultExportResolution, exportResolutions } from '../shared/export-resolutions.mjs'
import { jobCredits } from '../shared/billing.mjs'
import {syncLayoutSounds} from '../shared/layout-sounds.mjs'
import { backdropAt } from '../shared/video-backdrops.mjs'
import { hasBehindOverlays } from '../shared/overlay-motion.mjs'
import { isStyledOverlay } from '../shared/styled-overlays.mjs'
import { setupTimelineClipboard } from './timeline-clipboard.mjs'
import { mixOptions, mixProject } from './custom-mix.mjs'
import { regroupCues } from '../shared/caption-grouping.mjs'
import { assetById, assetCategories } from '../shared/asset-catalog.mjs'
import { samplePromptVideo } from './prompt-visuals.mjs'
import { applyPromptEdits, planLocalPrompt, promptPlanSchema } from '../shared/prompt-edits.mjs'

const $ = id => document.getElementById(id)
const one = selector => document.querySelector(selector)
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const icon = name => icons[name] || ''
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon) })
const state = {
  user: null, project: null, trackId: 'original', cueId: null, view: 'templates', filter: 'all', perCaption: false, zoom: 1,
  revision: 0, dirty: false, saving: null, saveTimer: null, playingMs: 0,
  job: null, exportSubmitting: false, uploading: false, toastTimer: null,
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
let overlayAnimation, behindOverlayAnimation, overlayAnimationInput, overlayAnimationPromise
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
  openPanel: () => { state.view = 'effects'; renderInspector() }, locked: () => locked(), api, notice, original:()=>state.originalPreview,
})
const locked = () => Boolean(state.job || state.uploading || state.exportSubmitting)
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
  repaint:()=>{paintPlayback();advanceAnimation()},refreshArtwork:()=>{overlayAnimationInput=undefined;backgrounds.invalidate();paintPlayback()},isOpen:()=>state.view==='overlays',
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
  audioTools:()=>timelineMedia.soundTabs('sfx'),
  openEffects:()=>{state.view='sound-effects';renderInspector()},
  repaint: () => { paintPlayback(); advanceAnimation() }, locked, notice, icon, escape:esc,
})
const mediaView = () => ({'video-clips':'video','background-music':'music','sound-effects':'sfx'})[state.view]
const timelineMedia = setupTimelineMedia({project:()=>state.project,video,panel:$('inspector-content'),layer:$('timeline-media-preview'),
  lanes:{video:$('timeline-video-clips'),music:$('timeline-music')},api,time:()=>state.playingMs,duration,seek,change,
  open:kind=>{state.view={video:'video-clips',music:'background-music',sfx:'sound-effects'}[kind];renderInspector();paintPlayback()},
  current:mediaView,notice,locked,icon,escape:esc,available:()=>Boolean(state.config?.timelineMedia),suspended:()=>state.originalPreview,detect:()=>{if(foregroundState?.id===state.project.id&&foregroundState.url)return notice('Foreground detection is ready.');$('foreground-retry').click()}})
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

async function api(url, method = 'GET', data, {keepalive = false, signal} = {}) {
  const raw = data instanceof FormData
  const response = await fetch(url, {
    method, keepalive, signal, headers: data && !raw ? { 'Content-Type': 'application/json' } : {},
    body: raw ? data : data ? JSON.stringify(data) : undefined,
  })
  const result = await response.json().catch(error => {
    if (response.ok) throw error
    return {}
  })
  if (!response.ok) {
    throw Object.assign(new Error(result.error || result.message || 'The request failed.'), { status: response.status })
  }
  return result
}
function uploadReelMedia(url,body){
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest()
    request.open('POST',url)
    request.responseType='json'
    request.timeout=20*60*1000
    request.upload.onprogress=event=>{
      if(event.lengthComputable)status('Uploading video · '+Math.round(event.loaded/event.total*100)+'%','clock')
    }
    request.upload.onload=()=>status('Preparing video…','clock')
    request.onload=()=>{
      if(request.status>=200&&request.status<300&&request.response)return resolve(request.response)
      reject(Object.assign(new Error(request.response?.error||'Upload failed (HTTP '+request.status+').'),{status:request.status}))
    }
    request.onerror=()=>reject(new Error('The upload connection was interrupted. Keep this tab open and retry.'))
    request.ontimeout=()=>reject(new Error('The upload took too long. Try a smaller file or a faster connection.'))
    request.onabort=()=>reject(new Error('Upload cancelled.'))
    request.send(body)
  })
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
  for (const id of ['translate', 'generate', 'export', 'rename', 'track', 'track-tools', 'add-cue', 'upload', 'account', 'new-reel']) $(id).disabled = locked()
  $('projects').disabled = locked() && state.job?.type !== 'export'
  $('inspector-content').inert = locked()
  $('cue-list').inert = locked()
  $('template-panel').inert = locked()
}
function change({audioOnly=false, immediate=false}={}) {
  state.editVersion=(state.editVersion??0)+1
  if (!audioOnly) {
    animationInput = undefined
    overlayAnimationInput = undefined
    const previous=state.project.document.soundEffects
    if(syncLayoutSounds(state.project.document)!==previous)captionSounds.renderLane()
    captionSounds.invalidate()
    updateGenerationButton()
  }
  if (!state.project.id) return
  state.dirty = true
  status('Saving…', 'clock')
  clearTimeout(state.saveTimer)
  state.saveTimer = setTimeout(() => save().catch(error => notice(error.message)), immediate ? 0 : 180)
}
async function save() {
  clearTimeout(state.saveTimer)
  while (state.saving) await state.saving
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
  if (state.dirty || state.saving || state.exportSubmitting) event.preventDefault()
})

const linkedProjectId = () => projectIdFromLocation(location)

function setProject(project, trackId, { preserveMedia = false, preserveUrl = false } = {}) {
  for(const effect of project.document?.videoEffects??[]){
    const fixed=reelTransitionFor(effect.type)?.[3]
    if(!fixed)continue
    effect.start=Math.min(effect.start,Math.max(0,(project.durationMs||effect.end)-fixed))
    effect.end=effect.start+fixed
  }
  if (state.project?.id!==project.id) state.perCaption=true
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
  $('timeline-track').style.setProperty('--timeline-grid-step',100/tickCount+'%')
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
      '" title="'+esc(cueText(cue))+' · '+fullTime(cue.start)+'–'+fullTime(cue.end)+'">'+
      '<span class="effect-handle start" data-caption-edge="start"></span><span class="overlay-clip-label">'+esc(cueText(cue))+
      '</span><span class="effect-handle end" data-caption-edge="end"></span></button>',
      'data-delete-timeline-cue="'+esc(cue.id)+'"','Delete caption')
  }).join('')
  effects.renderLane()
  overlays.renderLane()
  captionSounds.renderLane()
  thumbnail.renderLane()
  backgrounds.renderLane()
  timelineMedia.renderLanes()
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
    if (job?.needsRefresh) {
      entry.freeRefresh = true
      job = await api(url + '/foreground', 'POST', {})
    }
    if(!job){
      entry.message=state.user?.unlimitedCredits ? 'Foreground detection is included in your admin access.'
        : 'Foreground detection uses '+jobCredits('foreground',state.project.durationMs)+' credits.'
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
  if(locked()||!state.project.id||!confirm(state.user?.unlimitedCredits || foregroundState?.freeRefresh ? 'Run foreground detection?'
    : 'Run foreground detection for '+jobCredits('foreground',state.project.durationMs)+' credits?'))return
  foregroundState={id:state.project.id,approved:true,message:'Preparing the foreground…'}
  void prepareForeground(foregroundState)
  paintPlayback()
}
function paintPlayback() {
  const ms = state.playingMs
  paintMainAudio()
  if (!state.originalPreview) {
    thumbnail.paint(ms)
    effects.paint(ms)
    backgrounds.paint(ms)
    timelineMedia.paint(ms)
    paintStyledOverlays(ms)
    overlays.paint()
    captionSounds.tick(ms)
  }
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
  if (!state.originalPreview) paintCaption(total)
}
function paintStyledOverlays(ms) {
  const {document,width,height} = state.project
  const items = document.canvas?.overlays
  const hasBehind=hasBehindOverlays(document.canvas)
  if (!hasBehind && !items?.some(isStyledOverlay)) {
    overlayAnimationInput = undefined
    overlayAnimation?.update(null,ms)
    behindOverlayAnimation?.update(null,ms)
    return
  }
  if (!overlayAnimation) {
    overlayAnimationPromise ??= import('./animated-preview.tsx').then(({mountAnimatedPreview})=>{
      overlayAnimation = mountAnimatedPreview($('styled-overlay-preview'),
        error=>notice('The text overlay could not be previewed. '+error.message),undefined,()=>overlays.paint())
      behindOverlayAnimation=mountAnimatedPreview($('behind-overlay-preview'),error=>notice(error.message),undefined,()=>overlays.paint())
      paintPlayback()
    }).catch(error=>{
      overlayAnimationPromise = undefined
      notice('The text overlay preview could not load. '+error.message)
    })
    return
  }
  if (overlayAnimationInput?.items !== items) {
    const input = compositionFor([],defaultStyle,{width,height,fps:captionRenderFps,durationMs:duration()})
    input.captions.canvas = {overlays:[...items],overlayGroups:document.canvas?.overlayGroups}
    input.captions.uploadedOverlayFont = document.style.uploadedFont
    input.captions.uploadedOverlayFonts = document.style.uploadedFonts
    overlayAnimationInput = {items,input:{...input,layer:'front'},behind:{...input,layer:'behind'}}
  }
  overlayAnimation.update(overlayAnimationInput.input,ms)
  behindOverlayAnimation.update(hasBehind?overlayAnimationInput.behind:null,ms)
}
function captionLayers(cues, total) {
  const { document: { style }, width, height } = state.project
  const dimensions = { width, height, fps: captionRenderFps, durationMs: total }
  const front = compositionFor(cues, style, dimensions)
  const depth = trackUsesForeground(style,cues)
  const behind = depth ? { ...front, layer: 'behind' } : null
  if (depth) front.layer = 'front'
  return { front, behind }
}
function paintCaption(total = duration()) {
  const ms = state.playingMs
  const captionMs = transitionPreview?.time ?? ms
  const cue = video.paused ? selected() : null
  const active = transitionPreview?.cue ?? (cue && ms >= cue.start && ms < cue.end ? cue :
    track().cues.find(item => ms >= item.start && ms < item.end))
  const trackStyle = state.project.document.style
  const animated = Boolean(transitionPreview) || usesAnimatedStyle(trackStyle,track().cues)
  const style = captionStyleFor(trackStyle,active)
  const depth = Boolean(active && !style.hidden && usesForeground(style))
  const subject = backdropAt(state.project.document.timelineMedia,ms)?.backdropMode==='subject'
  const overlayDepth=state.project.document.canvas?.overlays?.some(item=>item.kind==='text' && item.behindPerson && ms>=item.start && ms<item.end)
  const wantsMatte=depth||subject||overlayDepth||(!state.originalPreview&&activeBackgroundEffects(state.project.document.videoEffects,ms).length>0)
  const maskUrl = foregroundSource(wantsMatte) || (foregroundState?.id === state.project.id && foregroundState?.url)
  const showBehind = foreground.update(maskUrl, ms, wantsMatte)
  $('behind-overlay-preview').hidden=!showBehind || !overlayDepth
  frame.classList.toggle('backdrop-matte-ready',showBehind)
  overlay.dataset.cue = active?.id || ''
  animatedLayer.dataset.cue = active?.id || ''
  behindLayer.dataset.cue = active?.id || ''
  let input
  let behind
  if (animated && !style.hidden) {
    const layers = transitionPreview?.layers ?? (animationInput ??= captionLayers(track().cues, total))
    input = layers.front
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
        },syncCaptionBoxHandle)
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
  syncCaptionBoxHandle()
  behindLayer.hidden = !showAnimation || !showBehind || !depth
  behindPreview?.update(behind ?? null, captionMs)
  overlay.hidden = !active || depth || Boolean(style.hidden) || showAnimation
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
  const words = captionWords(active, style)
  overlay.innerHTML = words.map((word, index) => (index === 0 ? '' : word.line === words[index - 1].line ? ' ' : '<br>') +
    '<span dir="auto" style="color:' + (word.color || (word.emphasis ? style.highlight : style.color)) + '">' + esc(style.caseMode ? word.text : captionCase(word.text, style)) + '</span>').join('')
}
function syncCaptionBoxHandle() {
  const handle = $('caption-box-handle')
  if (boxDrag) return
  const cue = selected()
  const allowed = cue && state.view==='text' && !state.originalPreview && video.paused &&
    !locked() && !animatedLayer.hidden && animatedLayer.dataset.cue===cue.id
  const box = allowed && animatedLayer.querySelector('[data-caption-box]')
  const bounds = box?.getBoundingClientRect?.()
  handle.hidden = !bounds?.width || !bounds.height
  if (handle.hidden) return
  const viewport = frame.getBoundingClientRect()
  handle.style.left = clamp(bounds.right-viewport.left-frame.clientLeft,6,frame.clientWidth-6)+'px'
  handle.style.top = clamp(bounds.bottom-viewport.top-frame.clientTop,6,frame.clientHeight-6)+'px'
}
let boxDrag
const boxHandle = $('caption-box-handle')
new ResizeObserver(syncCaptionBoxHandle).observe(frame)
boxHandle.addEventListener('pointerdown',event=>{
  const cue = selected()
  const bounds = animatedLayer.querySelector('[data-caption-box]')?.getBoundingClientRect()
  if (event.button!==0 || !cue || locked() || !bounds?.width || !bounds.height) return
  const style = captionStyleFor(state.project.document.style,cue)
  boxDrag = {cue,project:state.project,pointer:event.pointerId,x:event.clientX,y:event.clientY,width:bounds.width,height:bounds.height,
    boxWidth:style.boxWidth??100,boxHeight:style.boxHeight??100,left:boxHandle.offsetLeft,top:boxHandle.offsetTop}
  event.preventDefault()
})
window.addEventListener('pointermove',event=>{
  if (event.pointerId!==boxDrag?.pointer || boxDrag.project!==state.project) return
  const {cue,x,y,width,height,boxWidth,boxHeight,left,top} = boxDrag
  const nextWidth = clamp(Math.round(boxWidth*(1+2*(event.clientX-x)/width)),50,250)
  const nextHeight = clamp(Math.round(boxHeight*(1+2*(event.clientY-y)/height)),50,250)
  setCaptionAppearance(cue,{boxWidth:nextWidth,boxHeight:nextHeight})
  boxDrag.changed = true
  animationInput = undefined
  boxHandle.style.left = clamp(left+width*(nextWidth/boxWidth-1)/2,6,frame.clientWidth-6)+'px'
  boxHandle.style.top = clamp(top+height*(nextHeight/boxHeight-1)/2,6,frame.clientHeight-6)+'px'
  paintPlayback()
})
function finishBoxResize(event) {
  if (event.pointerId!==boxDrag?.pointer) return
  const {project,changed} = boxDrag
  boxDrag = undefined
  if (project!==state.project) return
  if (changed) change()
  renderInspector()
  paintPlayback()
}
window.addEventListener('pointerup',finishBoxResize)
window.addEventListener('pointercancel',finishBoxResize)
boxHandle.addEventListener('keydown',event=>{
  const axis = {ArrowLeft:['boxWidth',-5],ArrowRight:['boxWidth',5],ArrowUp:['boxHeight',-5],ArrowDown:['boxHeight',5]}[event.key]
  const cue = selected()
  if (!axis || !cue || locked()) return
  event.preventDefault()
  const [key,step] = axis
  const value = captionStyleFor(state.project.document.style,cue)[key] ?? 100
  setCaptionAppearance(cue,{[key]:clamp(value+step,50,250)})
  change()
  renderInspector()
  paintPlayback()
})
new ResizeObserver(([entry]) => {
  frame.style.setProperty('--frame-unit', entry.contentRect.height / 100 + 'px')
}).observe(frame)
function seek(ms) {
  stopThumbnailPlayback()
  state.playingMs = clamp(ms, 0, state.originalPreview ? state.project.durationMs || duration() : duration())
  if (Number.isFinite(video.duration)) {
    const target = Math.min(video.duration, state.playingMs / 1000)
    if (Math.abs(target-video.currentTime) > .012) video.currentTime = target
  }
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
  if (!state.originalPreview && item && state.playingMs>=state.project.durationMs) {
    if (state.playingMs<state.project.durationMs+item.duration) return playThumbnail()
    seek(0)
  }
  if (video.paused) {
    if(!state.originalPreview)voiceAudio(state.project.document.voiceEffects,true)
    const sound = state.project.document.captionSound
    if (!state.originalPreview && ((sound?.id && sound.id !== 'none' && sound.volume) || state.project.document.soundEffects?.length)) captionSounds.unlock()
    video.play().catch(() => notice('This video could not be played.'))
  }
  else video.pause()
}
video.addEventListener('loadedmetadata', () => {
  if (state.playingMs > 15) video.currentTime = Math.min(video.duration, state.playingMs / 1000)
})
let bufferTimer
for (const event of ['waiting','playing','pause','seeked','canplay','emptied','error']) video.addEventListener(event,()=>{
  clearTimeout(bufferTimer)
  frame.classList.remove('preview-buffering')
  if (event==='waiting' && !video.paused) bufferTimer=setTimeout(()=>frame.classList.add('preview-buffering'),500)
  if (['playing','seeked','canplay'].includes(event)) advanceAnimation()
})
for (const event of ['loadeddata', 'seeked']) video.addEventListener(event, () => {
  paintLibraryPoster()
  if (state.project && (hasBehindOverlays(state.project.document.canvas) || trackUsesForeground(state.project.document.style,track().cues) ||
    backdropAt(state.project.document.timelineMedia,state.playingMs)?.backdropMode==='subject'))paintPlayback()
})
video.addEventListener('timeupdate', () => {
  const thumb=!state.originalPreview && state.project?.document.thumbnail
  if (thumb && state.playingMs>=state.project.durationMs) return
  if (Math.abs(video.currentTime * 1000 - state.playingMs) < 50 && video.paused) return
  state.playingMs = Math.min(thumb ? state.project.durationMs-1 : Infinity,Math.round(video.currentTime * 1000))
  paintPlayback()
})
video.addEventListener('ended',()=>{
  if (state.originalPreview || !state.project?.document.thumbnail || state.playingMs>=state.project.durationMs) return
  state.playingMs=state.project.durationMs
  playThumbnail()
})
for (const type of ['play', 'pause']) video.addEventListener(type, () => {
  $('play').innerHTML = icon(video.paused && thumbnailFrame===undefined ? 'play' : 'pause')
  if (state.view==='templates' || state.view==='my-templates') {
    if (type==='play') cancelCardAnimation()
    else renderTemplates()
  }
  if (state.project) paintPlayback()
  if (type === 'play') advanceAnimation()
})
function advanceAnimation() {
  if (animationFrame != null || video.paused || video.ended || state.originalPreview) return
  animationFrame = requestAnimationFrame(() => {
    animationFrame = undefined
    if (video.paused || video.ended || video.seeking || video.readyState<3 || state.originalPreview) return
    const sound = state.project.document.captionSound
    if (usesAnimatedStyle(state.project.document.style,track().cues) || state.project.document.canvas?.background || state.project.document.canvas?.backgrounds?.length || state.project.document.canvas?.overlays?.length || state.project.document.videoEffects?.length || (sound?.id !== 'none' && sound?.volume) || state.project.document.soundEffects?.length || state.project.document.timelineMedia?.length) {
      const ms=Math.min(state.project.document.thumbnail?state.project.durationMs-1:Infinity,Math.round(video.currentTime * 1000))
      if (ms!==state.playingMs) {state.playingMs=ms;paintPlayback()}
      advanceAnimation()
    }
  })
}
$('play').onclick = pausePlay
$('rewind').onclick = () => seek(0)
$('forward').onclick = () => seek(duration())
const mixPanel = $('inspector-content')
const voiceAudio=voicePreview(video,notice)
function paintMainAudio() {
  voiceAudio(state.originalPreview?undefined:state.project.document.voiceEffects)
  const mix = state.project.document.audioMix
  const muted = Boolean(state.originalPreview ? state.originalMuted : mix?.master?.muted)
  const gain = state.originalPreview ? (muted ? 0 : 1) : audioGain(mix?.original)*audioGain(mix?.master)
  if (video.volume !== gain) video.volume = gain
  if (video.muted !== (gain===0)) video.muted = gain===0
  const button = $('mute')
  if (button.getAttribute('aria-pressed') !== String(muted)) {
    button.setAttribute('aria-pressed',String(muted))
    button.title = muted ? 'Unmute final audio' : 'Mute final audio'
    button.innerHTML = icon(muted ? 'volume-x' : 'volume-2')
  }
}
function setMix(channel, patch) {
  const doc = state.project.document
  doc.audioMix ??= {}
  doc.audioMix[channel] = {...doc.audioMix[channel],...patch}
  paintPlayback()
}
function renderAudioMixer() {
  const mix=state.project.document.audioMix
  mixPanel.innerHTML='<div class="audio-mixer"><p>Set the levels for preview and export. Select a timeline clip to adjust it individually.</p>'+
    audioChannels.map(([id,label])=>audioControl('mix-'+id,label,mix?.[id],icon)).join('')+'</div>'+
    '<section class="voice-effects"><h3>Audio effects</h3><p>Apply to the original video audio.</p>'+
    voiceEffects.map(([key,label,glyph])=>{
      const settings=state.project.document.voiceEffects
      return '<div class="voice-effect"><label><input type="checkbox" data-voice-effect="'+key+'"'+(settings?.[key]?' checked':'')+'>'+
        '<span class="voice-icon">'+icon(glyph)+'</span><strong>'+label+'</strong></label>'+
        (key==='denoise'?'<label class="voice-reduction"'+(settings?.denoise?'':' hidden')+'>Reduction <output id="voice-reduction-value">'+
          (settings?.reduction??12)+' dB</output><input type="range" data-voice-effect="reduction" min="3" max="30" value="'+(settings?.reduction??12)+'"></label>':
          '<label class="voice-reduction"'+(settings?.[key]?'':' hidden')+'>Amount <output>'+(settings?.strength?.[key]??50)+
          '%</output><input type="range" data-voice-amount="'+key+'" min="0" max="100" value="'+(settings?.strength?.[key]??50)+'"></label>')+
        (key==='dereverb'&&settings?.dereverb?'<small>Reduces room tails between words.</small>':'')+'</div>'
    }).join('')+'</section>'
}
$('mute').onclick=()=>{
  if (!state.originalPreview) return toggleMix('master')
  state.originalMuted=!state.originalMuted
  paintMainAudio()
}
one('.preview-compare').onclick=event=>{
  const version=event.target.closest('[data-preview-version]')
  if(!version)return
  state.originalPreview=version.dataset.previewVersion==='original'
  frame.classList.toggle('original-preview',state.originalPreview)
  for(const button of version.parentElement.children)button.setAttribute('aria-pressed',button===version)
  if(state.originalPreview){
    stopThumbnailPlayback()
    captionSounds.invalidate()
    effects.pauseBackdrop()
    timelineMedia.pause()
    foreground.update('',0,false)
    $('foreground-status').hidden=true
    if(state.playingMs>state.project.durationMs)seek(state.project.durationMs)
  }
  paintPlayback()
  advanceAnimation()
}
function toggleMix(channel) {
  if (locked()) return
  setMix(channel,{muted:!state.project.document.audioMix?.[channel]?.muted})
  change({audioOnly:true})
  if (state.view==='audio-mixer') {
    renderAudioMixer()
    mixPanel.querySelector('[data-audio-mute="mix-'+channel+'"]').focus({preventScroll:true})
  }
}
mixPanel.addEventListener('click',event=>{
  const key=event.target.closest('[data-audio-mute^="mix-"]')?.dataset.audioMute
  if (key) toggleMix(key.slice(4))
})
mixPanel.addEventListener('input',event=>{
  const input=event.target
  const effect=input.dataset.voiceEffect,amount=input.dataset.voiceAmount
  if((effect||amount) && !locked()){
    const doc=state.project.document
    doc.voiceEffects=amount?{...doc.voiceEffects,strength:{...doc.voiceEffects?.strength,[amount]:input.valueAsNumber}}:
      {...doc.voiceEffects,[effect]:input.type==='checkbox'?input.checked:input.valueAsNumber}
    if(input.type==='checkbox')input.closest('.voice-effect').querySelector('.voice-reduction').hidden=!input.checked
    if(amount)input.parentElement.querySelector('output').value=input.value+'%'
    if(effect==='reduction')$('voice-reduction-value').value=input.value+' dB'
    if(effect==='dereverb'){renderAudioMixer();mixPanel.querySelector('[data-voice-effect=dereverb]')?.focus({preventScroll:true})}
    voiceAudio(state.originalPreview?undefined:doc.voiceEffects,true)
    change({audioOnly:true})
    return
  }
  if (!input.dataset.audioVolume?.startsWith('mix-') || locked()) return
  setMix(input.dataset.audioVolume.slice(4),{volume:input.valueAsNumber})
  paintAudioControl(input)
  change({audioOnly:true})
})
$('seek').oninput = event => seek(Number(event.target.value))
function seekTimeline(event) {
  const bounds = $('timeline-track').getBoundingClientRect()
  seek(Math.round(clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * duration()))
}
$('timeline-scale').onclick = seekTimeline
$('waveform').onclick = seekTimeline
setupTimelineClipboard({lane:$('timeline-track'),copy:$('copy-timeline'),paste:$('paste-timeline'),project:()=>state.project,
  track,time:()=>state.playingMs,locked,notice,seek:seekTimeline,commit:()=>{change();renderCues();renderInspector();paintPlayback()}})
function markTimelineLane(event){
  const row=event.target.closest('.timeline-lane,.timeline-scale')
  if(!row)return
  const lanes=[...$('timeline-track').querySelectorAll('.timeline-scale,.timeline-lane')]
  const active=lanes.indexOf(row)
  lanes.forEach((lane,index)=>lane.classList.toggle('active-lane',index===active))
  Array.from(one('.timeline-labels').children).forEach((label,index)=>label.classList.toggle('active-lane',index===active))
}
for(const event of ['pointerdown','focusin'])$('timeline-track').addEventListener(event,markTimelineLane)
const cueLane=$('timeline-cues')
let cueTrim
cueLane.addEventListener('pointerdown',event=>{
  const edge=event.target.closest('[data-caption-edge]')?.dataset.captionEdge
  const button=event.target.closest('[data-cue]')
  const cue=track().cues.find(item=>item.id===button?.dataset.cue)
  if(!edge||!cue||locked()||event.button!==0)return
  event.preventDefault()
  video.pause()
  cueTrim={id:event.pointerId,edge,cue,start:cue.start,end:cue.end,x:event.clientX,slot:button.parentElement,owner:track(),total:duration()}
})
window.addEventListener('pointermove',event=>{
  if(cueTrim?.id!==event.pointerId||cueTrim.owner!==track())return
  const {x,edge,cue,start,end,slot,total}=cueTrim
  const width=cueLane.getBoundingClientRect().width
  if(!width)return
  const delta=Math.round((event.clientX-x)*total/width)
  const min=Math.min(100,end-start)
  const maximum=Math.max(end,state.project.durationMs||duration())
  cue[edge]=edge==='start'?clamp(start+delta,0,end-min):clamp(end+delta,start+min,maximum)
  slot.style.left=cue.start*100/total+'%'
  slot.style.width=(cue.end-cue.start)*100/total+'%'
  slot.firstElementChild.title=fullTime(cue.start)+'–'+fullTime(cue.end)
})
function finishCueTrim(event){
  if(!cueTrim || (event.pointerId!=null&&cueTrim.id!==event.pointerId))return
  const {cue,start,end,owner}=cueTrim
  cueTrim=undefined
  if(owner!==track())return
  if(event.type!=='pointerup'){Object.assign(cue,{start,end});renderCues();return}
  if(cue.start!==start||cue.end!==end){
    const retime=ms=>cue.start+Math.round(clamp((ms-start)/(end-start),0,1)*(cue.end-cue.start))
    for(const word of cue.words){
      if(Number.isFinite(word.start))word.start=retime(word.start)
      if(Number.isFinite(word.end))word.end=retime(word.end)
    }
    change({immediate:true})
  }
  chooseCue(cue.id)
}
for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,finishCueTrim)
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
  'silk-rise': { demo:0, title:'Story', line:'Tell your own',color:'#ffc9bb' },
  'neon-drift': { demo:1, title:'CREATE', line:'Make room to',color:'#d9ff66' },
  'silver-arc': { demo:2, title:'VOICE', line:'Find your own',color:'#dceaff' },
  'gold-wipe': { demo:0, title:'HOME', line:'Let’s find your',color:'#ffd577' },
  'echo-drop': { demo:1, title:'AHEAD', line:'Keep moving',color:'#d4b4ff' },
}
function demoArtwork(preset) {
  const legacy=depthExamples[preset.id]
  const demo=preset.demo??legacy.demo
  const depth=usesForeground(preset.style)
  const rows=legacy ? [
    {text:legacy.title,behind:true,style:{top:'33%',fontSize:'27cqw',color:legacy.color}},
    {text:legacy.line,style:{top:'66%',fontSize:'9cqw',color:'#fffdf5'}},
  ] : demoCaptionRows(preset)
  const staticRows=behind=>rows.filter(row=>Boolean(row.behind)===behind).map(row=>{
    const css=Object.entries(row.style).map(([key,value])=>key.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())+':'+value).join(';')
    return '<span class="demo-caption-row" data-serif="'+Boolean(row.serif)+'" data-gradient="'+Boolean(row.gradient)+'" style="'+esc(css)+'">'+esc(row.text)+'</span>'
  }).join('')
  return '<span class="demo-footage" data-demo-id="'+demo+'"><img alt="" loading="lazy" decoding="async" src="'+demoPoster(demo)+'">'+
    '<canvas data-demo-base></canvas>'+(depth?'<span class="demo-layer demo-behind demo-static">'+staticRows(true)+'</span>'+
    '<span class="demo-layer demo-behind demo-animation depth-behind"></span><img class="demo-subject" alt="" loading="lazy" decoding="async" src="'+
    demoPoster(demo,true)+'"><canvas data-demo-subject></canvas>':'')+
    '<span class="demo-layer demo-front demo-static">'+staticRows(false)+'</span><span class="demo-layer demo-front demo-animation depth-front"></span></span>'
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
  previous.stopFootage?.()
  if(previous.footage)delete previous.footage.dataset.captionReady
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
    const sample = preset.demo!==undefined || depthExamples[id] ? demoArtwork(preset) : regional ? regionalCard(id, language) + animation : id === 'clean'
      ? '<span class="clean-sample">The little <b>things.</b></span>' + animation : templateArtwork(preset, animation)
    return '<button type="button" class="template-card" data-preset="' + id + '" aria-pressed="' + isSelected + '" title="' + esc(description) + '"><span class="template-art" aria-hidden="true">' + sample + '</span><span class="template-name">' + esc(label + (regional ? ' ' + language[1] : '')) + '</span></button>'
  }).join('') : '<div class="blank">No styles match your search.</div>'
  $('template-grid').scrollTop = scroll
  previewObservers = [...$('template-grid').querySelectorAll('[data-preset]')].map(card =>
    observePreview(card, visible => visible ? animateTemplate(card) : stopTemplate(card)))
}
function animateTemplate(card, personal) {
  const preset = personal ? {id:'personal',style:personal.style,sample:personal.style.referenceDesign?.sample || 'Make it yours.'} : styleById.get(card?.dataset.preset)
  if (!preset || !video.paused || cardAnimations.has(card)) return
  const active = {card}
  active.footage=card.querySelector('.demo-footage')
  if(active.footage)active.stopFootage=mountDemoFootage(active.footage,Number(active.footage.dataset.demoId))
  cardAnimations.set(card, active)
  import('./animated-preview.tsx').then(({ mountAnimatedPreview }) => {
    if (cardAnimations.get(card) !== active) return
    const depth = active.footage && usesForeground(preset.style)
    const legacy = depthExamples[preset.id]
    const dimensions = active.footage ? { ...clipDimensions, width:288,height:512,durationMs:demoDuration } : clipDimensions
    const sample = legacy ? legacy.line + ' ' + legacy.title : preset.group === 'Regional' ? previewRegion(preset.id,previewLanguage()).join('\n') : preset.sample
    const example = sample ? makeCue(sample,0,dimensions.durationMs) : templateCue
    if (legacy) example.words.at(-1).marked = true
    const cue = personal || ['Hook Collection', 'Regional', 'Lyrics', 'Real Estate', 'Shine', 'Behind objects'].includes(preset.group) || preset.id === 'clean'
      ? { ...example, positionOverride: true, y: 50 } : example
    const animation = compositionFor([cue], preset.style, dimensions)
    const layers = depth ? [['.depth-behind','behind'],['.depth-front','front']] : [[active.footage?'.depth-front':'.template-animation','all']]
    const inputs = layers.map(([,layer]) => ({...animation,layer}))
    // Style SVGs have reusable mask IDs. A thumbnail must not resolve masks from the main preview.
    let ready = 0
    active.players = layers.map(([selector]) => {
      const element = card.querySelector(selector)
      const host = element.shadowRoot || element.attachShadow({mode:'open'})
      return mountAnimatedPreview(host, () => stopTemplate(card), () => {
        if (++ready === layers.length) {
          card.classList.add('playing-template')
          if(active.footage)active.footage.dataset.captionReady='true'
        }
      })
    })
    const start = performance.now()
    const next = now => {
      if (cardAnimations.get(card) !== active) return
      const elapsed=Math.floor((now-start)*.015)/.015
      const time=active.footage ? demoCaptionTime(elapsed) : elapsed % dimensions.durationMs
      active.players.forEach((player, index) => player.update(inputs[index],time))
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
    delete selected().appearance
    refreshCueTemplate()
  } else applyPreset(card.dataset.preset)
}
function refreshCueTemplate() {
  change({immediate:true})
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
function setDefaultPreset(doc, trackId, id) {
  const preset = styleById.get(id)
  if (!preset) return
  for (const cue of doc.tracks.find(track=>track.id===trackId).cues) delete cue.template
  const previous = doc.style
  doc.style = { ...structuredClone(preset.style), transition: previous.transition, motion: previous.motion, background: previous.background, scale: previous.scale }
  if (previous.uploadedFont) doc.style.uploadedFont = previous.uploadedFont
  if (previous.uploadedFonts) doc.style.uploadedFonts = previous.uploadedFonts
  if (previous.background === 'solid') doc.style.backdrop = previous.backdrop
  return preset
}
function applyPreset(id, quiet = false) {
  const preset=setDefaultPreset(state.project.document,state.trackId,id)
  if(!preset)return
  if (quiet) return
  change({immediate:true})
  for (const card of $('template-grid').querySelectorAll('[data-preset]')) card.setAttribute('aria-pressed', card.dataset.preset === id)
  $('current-style').textContent = preset.label
  const cue = track().cues.find(item => state.playingMs >= item.start && state.playingMs < item.end) || selected() || ordered(track().cues)[0]
  if (video.paused && cue) {
    state.cueId = cue.id
    if (state.playingMs<cue.start || state.playingMs>=cue.end)seek(previewTime(cue))
    document.querySelectorAll('[data-cue].cue,[data-cue].timeline-cue').forEach(button=>{
      const active=button.dataset.cue===cue.id
      button.classList.toggle('selected',active)
      button.setAttribute('aria-pressed',active)
    })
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
  for (const cue of track().cues) delete cue.template
  state.project.document.style = style.data
  change()
  renderInspector()
  if (video.paused && selected()) seek(previewTime(selected()))
  paintPlayback()
  advanceAnimation()
  notice(template.name+' applied as the default caption style.')
}
const creditNote = (cost) => state.user?.unlimitedCredits ? 'Included with your unlimited admin credits.' : cost
function showImageTemplateDialog() {
  showDialog('Create template from image',field('Template name','name','text','required maxlength="40"')+
    field('Reference image','image','file','required accept="image/png,image/jpeg,image/webp"')+
    '<p>AI studies the lettering, layout, gradients, and finishes to make an editable caption style. '+creditNote('Costs 1 credit.')+'</p>','Analyze and save',async (form,button)=>{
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
  return [0, 1, 2].map(index => {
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
  const cue = selected()
  if (!cue) return
  const style = captionStyleFor(state.project.document.style,cue)
  const rows = [...(style.lineTypography || [])]
  rows[index] = { ...rows[index], [property]: value }
  if (value === undefined) delete rows[index][property]
  if (!Object.keys(rows[index]).length) rows[index] = null
  setCaptionAppearance(cue,{lineTypography:Array.from(rows, row => row || null)})
  change()
  paintPlayback()
}
function setCaptionAppearance(cue, values) {
  cue.appearance = {...cue.appearance,...values}
}
function renderEditTools(panel, cue, style) {
  if (!cue) {
    panel.innerHTML = '<div class="blank">Select or add a caption to customize it.</div>'
    return
  }
  const position = cue && cuePosition(cue)
  const preset = styleById.get(style.preset)
  const box = preset?.group === 'Lyrics' ? style.box && style.overrides?.includes('box') : style.box
  const modes = [['original','As typed','Aa'],['lower','Lowercase','aa'],['upper','Uppercase','AA'],['title','Title case','Ab']]
  const selectedMode = style.caseMode || (style.uppercase ? 'upper' : style.preset ? '' : 'original')
  const scale = style.scale ?? 100
  const lines = [[0,'Automatic'],[1,'One line'],[2,'Two lines'],[3,'Three lines']]
  panel.innerHTML = [
    '<div class="caption-scope"><div><strong>Selected caption</strong><small>Changes here affect this caption.</small></div><button type="button" class="button secondary" id="apply-caption-track">Apply to track</button></div>',
    '<div class="edit-actions"><button type="button" class="button secondary" id="save-personal-template">' + icon('copy') + ' Save as my template</button>' +
      '<button type="button" class="button secondary" id="reset-appearance">Reset appearance</button></div>',
    cue ? '<div class="field edit-text"><label for="cue-content">Caption text</label><textarea id="cue-content" rows="2">' + esc(cueText(cue)) + '</textarea></div>' :
      '<div class="blank">Select or add a caption to edit its text and position.</div>',
    cue ? '<div class="edit-position"><div class="edit-heading">Position</div><div class="edit-position-controls">' + ['x','y'].map(axis =>
      '<label><span>' + axis.toUpperCase() + '</span><input type="number" aria-label="' + axis.toUpperCase() + ' position (%)" min="0" max="100" step=".1" data-axis="' + axis + '" value="' + position[axis] + '"></label>').join('') +
      '<button type="button" class="button secondary" id="center-caption">' + icon('move') + ' Center</button>' +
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
    '<div class="pair caption-spacing">'+[['wordSpacing','Word spacing',25,250],['lineSpacing','Line spacing',60,220]].map(([key,label,min,max])=>
      '<label class="field"><span>'+label+' <output>'+(style[key]??100)+'%</output></span><input type="range" aria-label="'+label+
      '" min="'+min+'" max="'+max+'" data-style="'+key+'" value="'+(style[key]??100)+'"></label>').join('')+'</div>',
    '<div class="field edit-colors"><span>Colors</span><div class="colors">' + [['color','Text'],['highlight','Highlight'],['backdrop','Box'],['boxBorder','Border']].map(([key,label]) =>
      '<label><input type="color" aria-label="' + label + ' color" data-style="' + key + '" value="' + (style[key] ?? '#b3d35c') + '"><span>' + label + '</span></label>').join('') + '</div><div class="swatches" aria-label="Text color swatches">' +
      palette.map(([name,color]) => '<button type="button" title="' + name + '" aria-label="' + name + ' text color" style="--swatch:' + color + '" data-swatch="' + color + '" aria-pressed="' + (style.color.toLowerCase() === color) + '"></button>').join('') + '</div></div>',
    '<div class="toggles">' + [['bold','Bold'],['outline','Outline'],['box','Box'],['hidden','Hide this caption']].map(([key,label]) => '<label><input type="checkbox" data-style="' + key + '"' + ((key === 'box' ? box : style[key]) ? ' checked' : '') + '><span>' + label + '</span></label>').join('') + '</div>',
    '<details class="word-edit"><summary>Caption box size</summary><div class="pair">' +
      [['boxWidth','Box width'],['boxHeight','Box height']].map(([key,label])=>'<label class="field"><span>'+label+
        '</span><input type="range" min="50" max="250" aria-label="'+label+'" data-style="'+key+'" value="'+(style[key]??100)+'"></label>').join('')+'</div></details>',
    cue ? '<details class="word-edit"><summary>Word highlights, timing &amp; tools</summary><div class="field"><span>Highlight words</span><div class="words">' +
      cue.words.map((word,index) => word.text === '\n' ? '' : '<button type="button" class="word ' + (word.marked ? 'marked' : '') + '" data-word="' + index + '" aria-pressed="' + word.marked + '">' + esc(word.text) + '</button>').join('') +
      '</div></div><div class="field"><label for="word-color-choice">Individual word color</label><div class="pair word-color-row"><select id="word-color-choice">' +
      cue.words.map((word,index) => word.text === '\n' ? '' : '<option value="' + index + '">' + esc(word.text) + '</option>').join('') +
      '</select><input id="word-color" type="color" aria-label="Individual word color"></div><button class="link-button" id="reset-word-color">Reset word color</button></div>' +
      '<label class="field">Individual word font<select id="word-font"><option value="">Use caption font</option>'+
      typefaces.map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join('')+'</select></label>'+
      '<div class="pair"><div class="field"><label for="cue-start">Start (seconds)</label><input type="number" id="cue-start" min="0" step=".01" value="' + cue.start / 1000 +
      '"></div><div class="field"><label for="cue-end">End (seconds)</label><input type="number" id="cue-end" min="0" step=".01" value="' + cue.end / 1000 + '"></div></div>' +
      '<div class="text-actions"><button class="button secondary" id="replace">' + icon('search') + ' Find &amp; replace</button><button class="icon danger" id="delete-cue" title="Delete caption" aria-label="Delete caption">' + icon('trash-2') + '</button></div></details>' : '',
  ].join('')
  if (cue) updateWordColor()
}

let fontMenuObserver
function renderInspector() {
  fontMenuObserver?.disconnect()
  syncCaptionBoxHandle()
  const cue = selected()
  const style = captionStyleFor(state.project.document.style,state.view === 'text' ? cue : undefined)
  const view = state.view
  if (view !== 'transition') transitions.stopPreview()
  const editing = view === 'text'
  $('workspace-heading').textContent = {
    library:'Library','asset-library':'Stock media',text:'Customize', transcript:'Transcript', templates:'Templates', 'my-templates':'My Templates',
    transition:'Transitions', 'sound-effects':'Sound Effects', 'background-music':'Background music', 'video-clips':'Video clips','audio-mixer':'Audio mixer',
    backdrop:'Background', effects:'Effects', overlays:'Overlays',thumbnail:'Thumbnail',custom:'Custom mix',
  }[view]
  $('current-style').textContent = style.hidden ? 'Captions hidden' : style.referenceName || styleById.get(style.preset || 'clean').label
  document.querySelectorAll('.workspace-tabs [data-view]').forEach(button => {
    const active = button.dataset.view === view || (view==='background-music' && button.dataset.view==='sound-effects')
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
  if (view === 'asset-library') { renderAssetHub(panel); return }
  if (view === 'library') { renderLibrary(panel); return }
  if (view === 'effects') { effects.renderPanel(); return }
  overlays.paint()
  if (view === 'overlays') { overlays.renderPanel(); return }
  if (view === 'transition') { transitions.render(); return }
  if (view === 'sound-effects') {
    captionSounds.renderEffects()
    return
  }
  if (view==='audio-mixer') {renderAudioMixer();return}
  if (view==='video-clips'||view==='background-music') {timelineMedia.renderPanel(mediaView());return}
  if (view === 'thumbnail') { thumbnail.renderPanel(); return }
  if (view === 'backdrop') { backgrounds.render(); return }
  if (view === 'custom') { renderCustomMix(panel); return }

  renderEditTools(panel, cue, style)
}
let assetSearchTimer
let assetSearchSequence=0
const hubSearch={q:'',category:'',categories:assetCategories}
function renderAssetHub(panel){
  panel.innerHTML='<section class="editor-assets"><label>Category<select data-asset-category aria-label="Asset category"></select></label>'+
    '<label>Search this category<input type="search" maxlength="220" placeholder="Search names, Telugu aliases, or tags" data-asset-search></label>'+
    '<p role="status" data-asset-status></p><div data-asset-results></div><button hidden type="button" class="button secondary" data-asset-more>Load more</button></section>'
  const category=panel.querySelector('[data-asset-category]'),input=panel.querySelector('[data-asset-search]')
  const result=panel.querySelector('[data-asset-results]'),status=panel.querySelector('[data-asset-status]'),more=panel.querySelector('[data-asset-more]')
  const populate=()=>{
    category.replaceChildren(new Option('All categories',''),...hubSearch.categories.map(([id,label])=>new Option(label,id)))
    category.value=hubSearch.category
  }
  populate()
  input.value=hubSearch.q
  let offset=0
  async function load(append=false){
    const sequence=++assetSearchSequence
    const query=input.value.trim()
    more.hidden=true
    if(!append)result.replaceChildren()
    if(!query){
      status.textContent='Search to find assets.'
      return
    }
    status.textContent='Searching…'
    try {
      const params=new URLSearchParams({q:query,offset:String(append?offset:0)})
      if(hubSearch.category)params.set('category',hubSearch.category)
      const data=await api('/api/library-assets?'+params)
      if(sequence!==assetSearchSequence||!result.isConnected)return
      if(data.categories?.length){hubSearch.categories=data.categories;populate()}
      for(const item of data.items){
        const row=document.createElement('article')
        row.innerHTML='<div><strong></strong><small></small></div><button type="button" class="button secondary">+</button>'
        row.querySelector('strong').textContent=item.name
        row.querySelector('small').textContent=[item.teluguish,item.folder,item.format].filter(Boolean).join(' · ')
        if(item.source&&item.creator){
          const credit=document.createElement('a')
          credit.href=item.source
          credit.target='_blank'
          credit.rel='noopener noreferrer'
          credit.textContent=item.creator+' · '+(item.provider??'Pexels')
          row.querySelector('small').append(' · ',credit)
        }
        const button=row.querySelector('button')
        if(item.requiresLicense){
          const link=document.createElement('a')
          link.href=item.source
          link.target='_blank'
          link.rel='noopener noreferrer'
          link.className='button secondary'
          link.textContent='View license'
          button.replaceWith(link)
          result.append(row)
          continue
        }
        const action=['template','font','transition'].includes(item.category)?'Apply ':'Add to timeline '
        button.setAttribute('aria-label',action+item.name)
        button.title=action+item.name
        button.onclick=async()=>{
          button.disabled=true
          try { await insertHubAsset(item);status.textContent=item.name+' added.' }
          catch(error){status.textContent=error.message}
          finally{button.disabled=false}
        }
        result.append(row)
      }
      offset=data.next
      more.hidden=offset==null
      status.textContent=result.children.length?'':'No matching assets.'
    } catch(error){if(sequence===assetSearchSequence)status.textContent=error.message}
  }
  input.oninput=()=>{hubSearch.q=input.value;++assetSearchSequence;clearTimeout(assetSearchTimer);if(!input.value.trim()){void load();return}more.hidden=true;assetSearchTimer=setTimeout(()=>{if(input.isConnected)void load()},240)}
  category.onchange=()=>{hubSearch.category=category.value;clearTimeout(assetSearchTimer);void load()}
  more.onclick=()=>load(true)
  void load()
}
async function insertHubAsset(item){
  if(locked()||!state.project.hasMedia)throw Error('Open a video project before adding assets.')
  const project=state.project,trackId=state.trackId,version=state.editVersion,time=state.playingMs
  const category=item.kind??item.category,mode=item.engineId
  const edit=mode&&category==='template'?{kind:'template',id:mode}:
    mode&&category==='transition'?{kind:item.phase==='out'?'exit':'entrance',id:mode}:
    mode&&['effect','layout','background'].includes(category)?{kind:category==='background'?'background':'effect',id:mode,seconds:category==='effect'?5:10}:
    {kind:'asset',id:item.id,seconds:['video','green-screen','music','sfx'].includes(category)?project.durationMs/1000:undefined}
  const materials=edit.kind==='asset' && !(category==='font'&&mode)?await promptMaterials([edit],project.id):new Map()
  if(state.project!==project||state.trackId!==trackId||state.editVersion!==version)throw Error('The project changed while loading this asset. Try again.')
  const doc=structuredClone(project.document)
  if(category==='font'){
    const font=materials.get(item.id)?.font
    const cue=doc.tracks.find(track=>track.id===trackId)?.cues.find(row=>row.id===selected()?.id)
    const style=cue?(cue.appearance??={}):doc.style
    if(mode){Object.assign(style,{font:mode,useUploadedFont:false});if(!cue)style.overrides=[...new Set([...(style.overrides??[]),'font'])]}
    else if(font){
      const next=[...(doc.style.uploadedFonts??[]),font]
      if(!styleSchema.safeParse({...doc.style,uploadedFonts:next}).success)throw Error('The project font library is full.')
      doc.style.uploadedFonts=next
      Object.assign(style,{useUploadedFont:true,uploadedFontId:font.id})
    } else throw Error('This font is unavailable.')
  } else {
    const result=applyPromptEdits(doc,trackId,time,project.durationMs,[edit],id=>setDefaultPreset(doc,trackId,id),materials)
    if(!result.applied)throw Error('This asset could not be added to the current timeline.')
  }
  project.document=doc
  change({immediate:true})
  render()
  advanceAnimation()
  notice(item.name+' added.')
}
function paintLibraryPoster(){
  const poster=$('library-poster')
  if(!poster||video.readyState<2)return
  const context=poster.getContext('2d')
  const scale=Math.max(poster.width/video.videoWidth,poster.height/video.videoHeight)
  const width=video.videoWidth*scale,height=video.videoHeight*scale
  context.drawImage(video,(poster.width-width)/2,(poster.height-height)/2,width,height)
}
function renderLibrary(panel){
  panel.innerHTML='<div class="project-library"><div class="library-actions">'+
    '<button type="button" class="button secondary" data-library-action="new-reel">'+icon('plus')+' New reel</button>'+
    '<button type="button" class="button secondary" data-library-action="video-clips-tab">'+icon('film')+' Video clips</button>'+
    '<button type="button" class="button secondary" data-library-action="sound-effects-tab">'+icon('audio-lines')+' Audio</button></div>'+
    (state.project.hasMedia?'<article><canvas id="library-poster" width="300" height="170" aria-hidden="true"></canvas><div><strong>'+
      esc(state.project.title)+'</strong><small>Original video · '+shortTime(state.project.durationMs)+'</small></div></article>':
      '<p class="blank">Upload a video to start a project.</p>')+'</div>'
  paintLibraryPoster()
}
$('inspector-content').addEventListener('click',event=>{
  const action=event.target.closest('[data-library-action]')?.dataset.libraryAction
  if(action)$(action).click()
})
const customChoices=new Set(['templates','transitions','effects'])
function renderCustomMix(panel){
  panel.innerHTML='<section class="custom-mix"><p>Choose what to randomize at the playhead.</p><div>'+
    mixOptions.map(([id,label,help])=>'<label><input type="checkbox" data-mix-option="'+id+'"'+(customChoices.has(id)?' checked':'')+'>'+
    '<span><strong>'+label+'</strong><small>'+help+'</small></span></label>').join('')+
    '</div><button type="button" class="button primary" data-apply-mix>'+icon('sparkles')+' Apply random mix</button></section>'
  panel.querySelector('[data-apply-mix]').disabled=!customChoices.size
}
$('inspector-content').addEventListener('change',event=>{
  const option=event.target.dataset.mixOption
  if(!option)return
  if(event.target.checked)customChoices.add(option)
  else customChoices.delete(option)
  $('inspector-content').querySelector('[data-apply-mix]').disabled=!customChoices.size
})
$('inspector-content').addEventListener('click',event=>{
  if(!event.target.closest('[data-apply-mix]')||locked()||!customChoices.size)return
  const skipped=mixProject(state.project.document,track(),state.playingMs,state.project.durationMs,customChoices,id=>applyPreset(id,true))
  if(skipped.length<customChoices.size){change({immediate:true});render()}
  const names=mixOptions.filter(([id])=>skipped.includes(id)).map(([,label])=>label)
  notice(names.length?'Skipped: '+names.join(', ')+'. These options need media or available timeline space.':'Custom mix applied.')
})
function updateWordColor() {
  const cue = selected()
  const style = captionStyleFor(state.project.document.style,cue)
  const word = cue?.words[Number($('word-color-choice')?.value)]
  if (word) {
    $('word-color').value = word.color || (word.marked ? style.highlight : style.color)
    $('word-font').value = word.font || ''
  }
}
one('.workspace-tabs').onclick = event => {
  const button = event.target.closest('[data-view]')
  if (!button) return
  if (state.view !== button.dataset.view && ['templates','my-templates'].includes(button.dataset.view)) $('style-search').value=''
  if (button.dataset.view === 'templates') state.perCaption = Boolean(selected())
  state.view = button.dataset.view
  if (state.view === 'text') {
    const active = track().cues.find(cue => state.playingMs >= cue.start && state.playingMs < cue.end)
    if (active) state.cueId = active.id
    else if (selected() && video.paused) seek(previewTime(selected()))
    renderCues()
  }
  renderInspector()
  timelineMedia.paint(state.playingMs)
}
$('inspector-content').addEventListener('input', event => {
  const input = event.target
  const key = input.dataset.style
  const cue = selected()
  if (!key || !cue || locked()) return
  const value = key === 'lines' ? Number(input.value) || null : input.type === 'range' ? Number(input.value) : input.type === 'checkbox' ? input.checked : input.value
  setCaptionAppearance(cue,{[key]:value})
  const style = captionStyleFor(state.project.document.style,cue)
  if (key === 'hidden') $('current-style').textContent = style.hidden ? 'Captions hidden' : style.referenceName || styleById.get(style.preset || 'clean').label
  if (key === 'scale') $('scale-value').textContent = input.value + '%'
  if (key==='wordSpacing'||key==='lineSpacing')input.parentElement.querySelector('output').value=value+'%'
  if (key === 'color') document.querySelectorAll('[data-swatch]').forEach(button => button.setAttribute('aria-pressed', button.dataset.swatch === input.value))
  change()
  paintPlayback()
})
$('inspector-content').addEventListener('toggle', event => {
  const picker = event.target
  if (!picker.matches?.('.font-picker')) return
  if (!picker.open) return
  for (const other of picker.parentElement.closest('.inspector-content').querySelectorAll('.font-picker[open]')) {
    if (other!==picker) other.open=false
  }
  fontMenuObserver?.disconnect()
  fontMenuObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !picker.open) continue
      observer.unobserve(entry.target)
      const value = entry.target.dataset.fontChoice
      const local = value.startsWith('local:') && projectFont(state.project.document.style, value.slice(6))
      const face = local ? uploadedFontChoice(local) : typefaces.includes(value) && fontChoice(value)
      if (face) void import('./animated-preview.tsx').then(module => module.loadFontPickerFaces([face])).catch(() => {})
    }
  }, {root: picker.querySelector('.font-menu'), rootMargin: '48px'})
  for (const button of picker.querySelectorAll('[data-font-choice]')) fontMenuObserver.observe(button)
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
  const cue = selected()
  if (!cue) return
  const local = value.startsWith('local:')
  const uploadedFontId = local ? value.slice(6) : undefined
  if (picker === 'base') {
    setCaptionAppearance(cue,{useUploadedFont:local,uploadedFontId:uploadedFontId ?? null,font:local ? null : value || null})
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
  const cue = selected()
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
    if (cue && track().cues.includes(cue)) setCaptionAppearance(cue,{uploadedFontId:font.id,useUploadedFont:true,font:null})
    change()
    paintPlayback()
    renderInspector()
  } catch (error) { notice(error.message) }
})
$('inspector-content').addEventListener('click', event => {
  const button = event.target.closest('[data-line-size],[data-line-case]')
  if (!button) return
  const index = Number(button.dataset.lineSize ?? button.dataset.lineCase)
  const row = captionStyleFor(state.project.document.style,selected()).lineTypography?.[index]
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
  } else if (control.id === 'word-font') {
    const word=cue.words[Number($('word-color-choice').value)]
    if(!word)return
    if(typefaces.includes(control.value))word.font=control.value
    else delete word.font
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
  const style = captionStyleFor(state.project.document.style,cue)
  if (button.id === 'save-personal-template') {
    showDialog('Save as my template', field('Template name', 'name', 'text', 'required maxlength="40"') + '<p>Saved in this browser.</p>', 'Save template', form => {
      const name = String(form.get('name')).trim()
      if (!name) throw new Error('Enter a template name.')
      savePersonalTemplate({name,style:{...style,hidden:false}})
      renderInspector()
      notice(name + ' saved to My templates.')
    })
    return
  } else if (button.id === 'reset-appearance' && cue) {
    delete cue.appearance
  } else if (button.id === 'center-caption' && cue) {
    video.pause()
    centerCaption(cue)
  } else if (button.dataset.case && cue) {
    setCaptionAppearance(cue,{caseMode:button.dataset.case})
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
  } else if (button.id === 'apply-caption-track' && cue) {
    if (!cue.appearance && !cue.positionOverride && !cue.template) return notice('Customize this caption before applying it to the track.')
    const position = cuePosition(cue)
    for (const item of track().cues) {
      if (cue.appearance) setCaptionAppearance(item,structuredClone(cue.appearance))
      if (cue.positionOverride) Object.assign(item,position,{positionOverride:true})
      if (cue.template) item.template=cue.template
    }
    notice('Caption customization applied to this track.')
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
$('timeline-green-screen').onclick=()=>{
  if(locked())return
  if(!state.project.hasMedia)return notice('Upload a video first.')
  state.view='effects'
  renderInspector()
  document.querySelector('[data-main-key]')?.click()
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
    (track().cues.length?dialogButton('regroup-track','list','Regroup captions','Create a timed track using the existing words'):'') +
    (state.trackId === 'original' ? '' : dialogButton('remove-track', 'trash-2', 'Remove selected track'))
  showDialog('Track tools', options)
  $('import-srt').onclick = () => { dialog.close(); $('srt-file').click() }
  if($('regroup-track'))$('regroup-track').onclick=openRegroupDialog
  if ($('remove-track')) $('remove-track').onclick = () => showDialog('Remove this track?', '<p>' + esc(track().label) + ' and its captions will be removed from this project.</p>', 'Remove track', () => {
    state.project.document.tracks = state.project.document.tracks.filter(item => item.id !== state.trackId)
    state.trackId = state.project.document.tracks[0].id
    state.cueId = track().cues[0]?.id
    change()
    render()
  })
}
function openRegroupDialog(){
  showDialog('Regroup captions',
    '<div class="field"><label for="group-words">Words per caption</label><select id="group-words" name="words">'+
    '<option value="0">Natural phrases</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+'</option>').join('')+'</select></div>'+
    field('Characters per line','chars','number','min="12" max="80" value="28" required')+
    field('Minimum duration (ms)','minimum','number','min="0" max="3000" value="250" required')+
    field('Maximum duration (ms)','maximum','number','min="500" max="12000" value="3500" required')+
    '<p>Creates a new track with up to two lines per caption using the existing word timings.</p>','Create track',form=>{
      const project=state.project, source=track()
      if(project.document.tracks.length>=12)throw Error('Remove an unused track before creating another.')
      const minimum=Number(form.get('minimum')),maximum=Number(form.get('maximum'))
      if(maximum<minimum)throw Error('The maximum duration must be at least the minimum.')
      const cues=regroupCues(source.cues,project.durationMs,{words:Number(form.get('words')),chars:Number(form.get('chars')),minimum,maximum})
      if(cues.length>1500)throw Error('Choose larger groups to stay within the track caption limit.')
      const id=crypto.randomUUID()
      project.document.tracks.push({id,label:(source.label+' · Regrouped').slice(0,100),cues})
      state.trackId=id
      state.cueId=cues[0]?.id
      change({immediate:true})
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

function showAccount(_create = false, _after, { projectLink = false, draft, authError } = {}) {
  if (state.user) {
    showDialog('Account', '<p>Signed in as <strong>' + esc(state.user.name) + '</strong></p><p>' + esc(state.user.email) +
      '</p><p><a href="/billing">Credit balance and top-ups</a></p>', 'Sign out', async () => {
      await signOut()
      openWorkspace()
    })
    return
  }
  const message = authError === 'state_mismatch' || authError === 'state_invalid' || authError === 'state_not_found'
    ? 'This sign-in attempt expired or lost its browser cookie. Continue to start a fresh attempt in this tab.'
    : authError === 'access_denied' ? 'Google sign-in was canceled. You can try again.'
      : authError ? 'Google sign-in could not finish. You can try again.' : 'Save your edits and pick up your projects from any device.'
  showDialog(projectLink ? 'Sign in to open this project' : 'Sign in to CaptainHub', '<p>' + esc(message) + '</p>', 'Continue with Google', async () => {
    let callback = authError ? googleReturnPath() : projectLink ? location.pathname + location.search + location.hash : '/projects'
    if (draft?.file) {
      const key=await stageReel(draft.file)
      const {title,language,target,custom,preset}=draft
      sessionStorage.setItem('captainhub-reel-'+key,JSON.stringify({title,language,target,custom,preset,editPrompt:draft.editPrompt}))
      callback='/studio?reel='+encodeURIComponent(key)
    }
    await googleSignIn(callback)
    return false
  })
  dialog.dataset.mode='signin'
  $('cancel-dialog').hidden=true
  const google=$('dialog-actions').querySelector('[type="submit"]')
  google.className='button google-auth-button'
  google.insertAdjacentHTML('afterbegin','<img src="/google-signin.svg" width="20" height="20" alt="">')
}
$('account').onclick = () => {
  const id = linkedProjectId()
  if (!state.project.id && id) void openLinkedProject(id).catch(error => notice(error.message))
  else showAccount()
}
const loadProject = id => api('/api/projects/' + id, 'GET', undefined, {signal: AbortSignal.timeout(30_000)})
async function openProject(id, initialRequest) {
  await save()
  const url = '/api/projects/' + id
  status('Opening project…', 'clock')
  const project = await (initialRequest || loadProject(id))
  $('job-status').textContent = ''
  setProject(project)
  const initialTrack = state.trackId
  const initialTime = state.playingMs
  void api(url + '/jobs', 'GET', undefined, {signal: AbortSignal.timeout(30_000)}).then(jobs => {
    if (state.project !== project || locked()) return
    const generated = jobs.find(item => item.type === 'transcribe' && item.state === 'done')
    if (!state.dirty && !state.saving && state.trackId === initialTrack && state.playingMs === initialTime &&
      generated?.trackId && generated.trackId !== initialTrack) {
      setProject(project, generated.trackId, {preserveMedia: true, preserveUrl: true})
    }
    const pending = jobs.find(item => item.type !== 'foreground' && ['queued', 'running'].includes(item.state))
    if (pending) void monitor(pending)
    else showRecent(jobs)
  }).catch(() => {})
}
async function openLinkedProject(id, initialRequest) {
  if (state.user) {
    try {
      await openProject(id, initialRequest)
      dialog.close()
      return
    } catch (error) {
      if (error.status === 410) {
        showDialog('Project expired', '<p>The 24-hour download window has ended.</p><p><a href="/projects">Back to my projects</a></p>')
        return
      }
      if (error.status === 404) {
        showDialog('Project unavailable', '<p>This project may have been deleted or belong to another account.</p>', 'Switch account', async () => {
          await signOut()
          render()
          await openLinkedProject(id)
          return false
        })
        return
      }
      if (error.status !== 401) {
        status('Project could not load', 'clock')
        showDialog('Project could not load', '<p>Try opening the project again.</p>', 'Retry', async () => {
          await openLinkedProject(id)
          return false
        })
        return
      }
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
    options(sourceLanguages.filter(([,code]) => code.length !== 3).map(([label,code]) => [code,label]), draft.language) + '</select></div><div class="field"><label for="caption-language">Caption language</label><select id="caption-language" name="target">' +
    options([['','Same as the audio'], ...languages.filter(([name]) => state.config?.translation || state.config?.captions==='local' && offlineRomanization.has(romanizedAudio[name]))
      .map(([name]) => [name, name === 'Tenglish' ? 'Tenglish (romanized Telugu)' : name]),
      ...(state.config?.translation ? [['custom','Other language or style']] : [])], draft.target) +
    '</select></div></div><div id="custom-reel-language"' + (draft.target === 'custom' ? '' : ' hidden') + '>' +
    field('Language or style', 'custom', 'text', 'maxlength="80" value="' + esc(draft.custom || '') + '" placeholder="e.g. Italian with English tech terms"') + '</div>'
}
function captionHelp() {
  if (state.config?.captions === 'cloud') return 'Generating captions sends the audio to '+(state.config.transcriptionProvider==='groq'?'Groq':'OpenAI')+'.'
  if (state.config?.captions === 'local') return 'Audio is processed locally. For romanized captions, choose the matching spoken language.'
  return 'Caption generation needs a configured speech provider.'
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
  const existing = draft.projectId && state.project.id === draft.projectId
  const preset = !draft.projectId && styleById.get(draft.preset || (!state.project.id && state.project.document.style.preset))
  if (preset) draft.preset = preset.id
  const title = draft.title ?? (existing ? state.project.title : '')
  showDialog('Create a captioned reel',
    '<div class="reel-drop" id="reel-drop"><video class="reel-video" id="reel-video" controls playsinline preload="metadata" hidden></video><button class="icon reel-remove" id="reel-remove" type="button" aria-label="Remove selected video" hidden>' + icon('x') +
    '</button><div class="reel-drop-actions" id="reel-choose-panel"><button class="button secondary" type="button" id="reel-choose">' + icon('upload') + ' Choose or drop a video</button><small>MP4, MOV, WebM or MKV · Up to ' + (state.config?.maxUploadMb || 150) + ' MB</small></div></div>' +
    '<div id="reel-file-name" class="reel-file-name"></div>' + field('Project name','title','text','maxlength="100" value="' + esc(title) + '" placeholder="Use the video filename"') +
    '<label class="field">AI editing instructions (optional)<textarea name="editPrompt" maxlength="1200" rows="3" placeholder="Analyze this video and add suitable caption styles, images and clips">'+esc(draft.editPrompt??'')+'</textarea></label>'+
    languageFields(draft) + (preset ? '<p class="reel-help">Template · <strong>' + esc(preset.label) + '</strong></p>' : '') +
    '<p class="reel-help" id="reel-caption-help">' + (state.config ? captionHelp() : 'Checking caption availability…') + '</p><p class="credit-warning">'+creditNote('Generation uses 2 credits per video minute, or 3 with translation. Minutes round up.')+'</p>', 'Upload & generate captions', async (form, button) => {
      if (!draft.file && !draft.uploaded) throw new Error('Choose a video first.')
      const generate = button?.id !== 'reel-upload-only'
      const options = generate ? languageOptions(form) : undefined
      draft.title = String(form.get('title')).trim() || draft.file?.name.replace(/\.[^.]+$/, '').slice(0,100) || 'Untitled reel'
      draft.language = form.get('language')
      draft.target = form.get('target')
      draft.custom = form.get('custom')
      draft.editPrompt=String(form.get('editPrompt')??'').trim()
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
          setProject(project)
          status('Uploading and preparing video…', 'clock')
        }
        let captionJob
        if (!draft.uploaded) {
          const body = new FormData()
          body.set('video', draft.file)
          if (options) body.set('captions', JSON.stringify(options))
          const { captionJob: job, ...uploaded } = await uploadReelMedia('/api/projects/' + draft.projectId + '/media',body)
          draft.uploaded = uploaded
          captionJob = job
        }
        $('job-status').textContent = ''
        state.view = 'templates'
        setProject(draft.uploaded)
        const editPrompt=draft.editPrompt, projectId=draft.projectId
        if (captionJob) void monitor(captionJob).then(done=>{if(done&&editPrompt)void runInitialEdit(editPrompt,projectId)})
        else if (generate) {
          const done=await startJob('transcribe', options,true)
          if(done&&editPrompt) setTimeout(()=>void runInitialEdit(editPrompt,projectId),0)
        }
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
    generateButton.disabled = disabled || !state.config?.captions || !matchesLocalLanguage($('speech-language').value, $('caption-language').value)
    $('reel-upload-only').disabled = disabled
    $('reel-generate').textContent = state.uploading ? 'Uploading video…' : 'Upload & generate captions'
  }
  function setFile(file) {
    if (state.uploading || draft.uploaded) return
    if (file && !/\.(mp4|mov|webm|mkv|m4v)$/i.test(file.name)) { $('dialog-error').textContent = 'Choose an MP4, MOV, WebM, MKV or M4V video.'; return }
    if (file && state.config && file.size > state.config.maxUploadMb * 1024 * 1024) { $('dialog-error').textContent = 'This video exceeds the upload limit.'; return }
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
  void loadConfig().then(() => {
    if (!generateButton.isConnected || !dialog.open) return
    $('reel-caption-help').textContent = state.config ? captionHelp() : 'Caption availability could not be checked. Upload only is available.'
    syncButtons()
  })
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
      (cancelling ? 'Cancelling…' : 'Cancel export') + '</button>' : '') + '</div>' +
    '<small>Export continues in the background. Find the MP4 in Your exports.</small></div>'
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
      job.state === 'expired' ? '<small>Project expired</small>' :
      '<small>' + (label ? label + ' ' : '') + 'MP4 ready' + exportDuration(job) + '</small>') +
    (job.download && job.expiresAt ? '<small>Download before ' + esc(new Date(job.expiresAt).toLocaleString()) + '</small>' : '') +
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
function waitForExportStatus(delay) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', shown)
      resolve()
    }
    const shown = () => { if (!document.hidden) finish() }
    const timer = setTimeout(finish,delay)
    document.addEventListener('visibilitychange',shown)
  })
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
    let delay = 1500
    while (['queued', 'running'].includes(current.state)) {
      await waitForExportStatus(delay)
      try {
        current = await api(url)
        delay = 1500
      } catch (error) {
        if (job.type !== 'export' || !(error instanceof TypeError || error.status === 429 || error.status >= 500)) throw error
        delay = Math.min(10_000,delay*2)
        $('job-status').innerHTML = exportProgress(current) + '<small role="status">Reconnecting to check export status…</small>'
        continue
      }
      if (current.type === 'export' && pendingExport(current)) $('job-status').innerHTML = exportProgress(current)
    }
    if (current.state === 'failed') throw new Error(current.error || 'Processing failed.')
    if (current.state === 'cancelled') {
      $('job-status').textContent = 'Export cancelled'
      return
    }
    if (current.download) {
      state.project.expiresAt=current.expiresAt
      showRecent([current])
    }
    else {
      setProject(await api(apiRoot()), current.trackId, { preserveMedia: true })
      if (selected()) seek(previewTime(selected()))
      showRecent(await api(apiRoot() + '/jobs'))
      notice(job.type === 'translate' ? 'Translation track ready.' : current.provider === 'local' ? 'Captions generated locally.' : 'Captions ready.')
    }
    return current.state==='done'
  } catch (error) {
    $('job-status').textContent = error.message
    notice(error.message)
  } finally {
    state.job = null
    updateLock()
  }
}
async function startJob(type, extra = {}, wait=false) {
  const exportJob = type === 'export'
  if (exportJob) {
    if (state.exportSubmitting) return
    state.exportSubmitting = true
    updateLock()
  }
  try {
    await save()
    const job = await api(apiRoot() + '/jobs', 'POST', {type,revision:state.revision,trackId:state.trackId,...extra},
      {keepalive:exportJob})
    if(wait)return await monitor(job)
    void monitor(job)
  } finally {
    if (exportJob) {
      state.exportSubmitting = false
      updateLock()
    }
  }
}
const sourceLanguages = [
  ['Auto-detect', ''], ['English', 'en'],
  ...regionalLanguages.map(([code, language]) => [language, code]),
  ['Spanish', 'es'], ['French', 'fr'], ['Arabic', 'ar'], ['German','de'], ['Japanese', 'ja'], ['Korean', 'ko'],
  ['Chinese', 'zh'], ['Portuguese', 'pt'],
]
$('generate').onclick = async () => {
  await loadConfig()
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
  const content = languageFields(draft) + '<p>' + captionHelp() + '</p><p class="credit-warning">'+creditNote('Transcription costs 2 credits per video minute, or 3 with translation. Minutes round up.')+'</p>' +
    (regenerate ? '<p>Replaces the Original track and the last generated track for the caption language you choose.</p>' : '')
  showDialog(regenerate ? 'Regenerate captions' : 'Generate captions', content, regenerate ? 'Regenerate' : 'Generate',
    form => startJob('transcribe', { ...languageOptions(form), regenerate }))
  bindLanguageFields()
}
$('translate').onclick = async () => {
  await loadConfig()
  if (!gate()) return
  if (!track().cues.length) return notice('Add captions before translating.')
  if (!state.config?.translation) return notice('Translation between languages requires OpenAI to be configured.')
  const content = '<div class="field"><label for="target-language">Target language</label><select id="target-language" name="target">' +
    languages.map(([name]) => '<option>' + esc(name) + '</option>').join('') +
    '<option value="custom">Other language or style</option></select></div>' +
    '<div id="custom-target" hidden>' + field('Language or code-mixed style', 'custom', 'text', 'maxlength="80" placeholder="e.g. French with English tech terms"') + '</div>' +
    '<p class="credit-warning">'+creditNote('Translate into a new timed track for '+jobCredits('translate',state.project.durationMs)+' credits.')+'</p>'
  showDialog('Translate captions', content, 'Translate', form => startJob('translate', { target: form.get('target') === 'custom' ? form.get('custom') : form.get('target') }))
  $('target-language').onchange = event => {
    $('custom-target').hidden = event.target.value !== 'custom'
    $('field-custom').required = !($('custom-target').hidden)
  }
}
function downloadSubtitles(format) {
  const link = document.createElement('a')
  const local = !state.project.id
  link.href = local ? URL.createObjectURL(new Blob([(format==='vtt'?toVtt:toSrt)(track().cues)], { type: 'text/plain;charset=utf-8' })) : apiRoot() + '/'+format+'?track=' + encodeURIComponent(state.trackId)
  link.download = 'captions.'+format
  link.click()
  if (local) setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
$('export').onclick = () => {
  if (!track().cues.length && !hasCanvasArtwork(state.project.document.canvas) && !state.project.document.videoEffects?.length && !state.project.document.timelineMedia?.length) return notice('Add captions, artwork, or timeline media before exporting.')
  const options = Object.entries(exportResolutions).map(([id, { label }]) =>
    '<option value="' + id + '"' + (id === defaultExportResolution ? ' selected' : '') + '>' +
    (id === '1440p' ? '2K (1440p)' : label) + (state.user?.unlimitedCredits ? '' : ' · '+jobCredits('export',state.project.durationMs,{resolution:id})+' credits') + '</option>').join('')
  showDialog('Export', '<div class="field"><label for="export-resolution">MP4 resolution</label>' +
    '<select id="export-resolution" name="resolution">' + options + '</select></div>' +
    (state.config?.fastExport ? '<div class="field"><label for="export-mode">Render mode</label><select id="export-mode" name="renderMode"><option value="styled">Full style</option><option value="fast">Fast subtitles</option></select></div>' : '') +
    '<p class="credit-warning">'+creditNote('MP4 export uses the credits shown above. SRT and VTT downloads are free.')+'</p><p id="export-mode-help">Includes video effects, animated captions, backgrounds, overlays, timeline sounds, and the end thumbnail.</p>' +
    '<p class="credit-warning">'+(state.project.expiresAt
      ? 'This project and all its files will be deleted after '+esc(new Date(state.project.expiresAt).toLocaleString())+'.'
      : 'The first successful MP4 export starts a 24-hour timer. When it ends, this project and all its files are deleted.')+'</p>'+
    dialogButton('export-srt', 'file-text', 'Download SRT', 'Subtitles with text and timing')+
    dialogButton('export-vtt', 'file-text', 'Download VTT', 'WebVTT subtitles'), 'Export MP4', async form => {
    if (!gate()) return false
    if (!state.project.hasMedia) throw new Error('Upload a video to export an MP4.')
    await startJob('export', { resolution: form.get('resolution'),renderMode:form.get('renderMode') || undefined })
  })
  if ($('export-mode')) $('export-mode').onchange=event=>{
    $('export-mode-help').textContent=event.target.value==='fast'
      ? 'Includes video effects, static captions, timeline sounds, and the end thumbnail. Choose Full style for word animations, behind-person text, overlays, and backgrounds.'
      : 'Includes video effects, animated captions, backgrounds, overlays, timeline sounds, and the end thumbnail.'
  }
  for(const format of ['srt','vtt']) $('export-'+format).onclick=async()=>{
    try { await save(); downloadSubtitles(format); dialog.close() }
    catch (error) { $('dialog-error').textContent = error.message }
  }
}
const initialProject = linkedProjectId()
const entry = new URLSearchParams(location.search)
openWorkspace({ preserveUrl: Boolean(initialProject) })
let configRequest
function loadConfig() {
  if (state.config) return Promise.resolve(state.config)
  return configRequest ??= api('/api/config', 'GET', undefined, {signal: AbortSignal.timeout(12_000)})
    .then(config => { state.config = config })
    .catch(() => {})
    .finally(() => { configRequest = undefined })
}
void loadConfig()
const promptContexts=new WeakMap()
let promptUndo
async function promptMaterials(edits,projectId,allowUnavailable=false){
  const materials=new Map()
  for(const id of new Set(edits.filter(edit=>edit.kind==='asset').map(edit=>edit.id))){
    const builtin=assetById.get(id)
    if(builtin?.category==='sfx'){materials.set(id,builtin);continue}
    if(!projectId)throw new Error('Open a saved video project before adding library assets.')
    const item=await api('/api/projects/'+projectId+'/library-asset','POST',{id}).catch(error=>{if(!allowUnavailable)throw error;return null})
    if(!item)continue
    if(item.data){
      const blob=await (await fetch(item.data)).blob()
      item.image=await localImage(new File([blob],item.name,{type:blob.type}),960,true)
      delete item.data
    }
    materials.set(id,item)
  }
  return materials
}
$('toggle-prompt-panel').onclick=()=>{
  const panel=$('prompt-panel')
  panel.hidden=!panel.hidden
  $('toggle-prompt-panel').setAttribute('aria-expanded',String(!panel.hidden))
  if(!panel.hidden)$('editor-prompt')?.focus()
}
$('prompt-panel').addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    $('toggle-prompt-panel').click()
    $('toggle-prompt-panel').focus()
  }
})
const editorPromptBridge={
  async attach(file){
    if(locked())throw new Error('Wait for the current task to finish.')
    if(!file.type.startsWith('image/')){
      await showReel({file})
      return 'Video selected. Finish the upload to edit it with a prompt.'
    }
    const project=state.project
    if(!project.hasMedia)throw new Error('Open a video project before attaching an image.')
    const image=await localImage(file,960,true)
    if(state.project!==project||locked())throw new Error('The editor changed. Attach the image again.')
    if(!overlays.addImage(image))throw new Error('Could not add the image to this timeline.')
    return 'Image added at the playhead.'
  },
  async plan(prompt,automatic=false){
    if(locked())throw new Error('Wait for the current task to finish.')
    const context={project:state.project,trackId:state.trackId,time:state.playingMs,version:state.editVersion}
    automatic=automatic||/\b(?:analyze this video|auto edit|edit this reel)\b/i.test(prompt)
    const local=automatic?{edits:[],unsupported:[prompt]}:planLocalPrompt(prompt)
    const config=local.unsupported.length?(state.config??await loadConfig()):state.config
    let plan=local
    if(local.unsupported.length&&state.user&&context.project.id){
      try {
        await save()
        const request=local.unsupported.join('; ')
        const visual=(automatic||/\b(?:reel|screen|chroma|b.roll|match|suggest|suitable)\b/i.test(request))?await samplePromptVideo(video.currentSrc||video.src,Boolean(config?.promptPlanning)):{}
        context.request={prompt:request,trackId:context.trackId,automatic,...visual}
        context.requestAt=Date.now()
        const response=await api('/api/projects/'+context.project.id+'/prompt-plan','POST',context.request)
        const ai=promptPlanSchema.parse(response)
        plan={edits:[...local.edits,...ai.edits].slice(0,10),unsupported:ai.unsupported}
      } catch(error){if(!local.edits.length)throw error}
    }
    if(state.project!==context.project||state.trackId!==context.trackId||state.editVersion!==context.version)
      throw new Error('The editor changed while planning. Submit the prompt again.')
    const proposed={...plan,target:context.project.title+' · '+track().label+' · '+fullTime(context.time)}
    promptContexts.set(proposed,context)
    return proposed
  },
  async apply(plan){
    const context=promptContexts.get(plan)
    if(locked()||!context||state.project!==context.project||state.trackId!==context.trackId||state.editVersion!==context.version)
      throw new Error('The editor has changed. Prepare a new plan first.')
    const materials=await promptMaterials(plan.edits,context.project.id,true)
    if(state.project!==context.project||state.trackId!==context.trackId||state.editVersion!==context.version)
      throw new Error('The editor changed while loading assets. Prepare a new plan.')
    const before=state.project.document
    const doc=structuredClone(before)
    const captionsMissing=!track().cues.length
    const generate=plan.edits.some(edit=>edit.kind==='generate')
    const delayed=generate&&captionsMissing?plan.edits.filter(edit=>['animation','entrance','exit','position','captionColor'].includes(edit.kind)):[]
    const result=applyPromptEdits(doc,state.trackId,context.time,state.project.durationMs,plan.edits.filter(edit=>!delayed.includes(edit)),
      id=>setDefaultPreset(doc,state.trackId,id),materials)
    if(context.request?.automatic){
      const cues=doc.tracks.find(row=>row.id===state.trackId)?.cues??[]
      const telugu=cues.filter(cue=>{
        const letters=(cueText(cue).match(/\p{L}/gu)??[])
        return letters.length>0&&letters.filter(letter=>/\p{Script=Telugu}/u.test(letter)).length/letters.length>=.8
      })
      if(telugu.length){
        for(const [index,cue] of telugu.entries()){
          cue.template='shine-cinematic-gold'
          cue.appearance={...cue.appearance,useUploadedFont:false,font:index%2?'Suguna':'Ponnala'}
          cue.transitions={...defaultTransition,...cue.transitions,word:true,wordEffect:'letter-focus'}
        }
        result.applied++
      }
    }
    if(result.applied){
      state.project.document=doc
      change({immediate:true})
      promptUndo={project:state.project,document:before,version:state.editVersion}
      render()
      advanceAnimation()
    }
    promptContexts.delete(plan)
    if(result.generate){
      const config=state.config??await loadConfig()
      if(!context.project.hasMedia||!gate()||!config?.captions){
        result.skipped.push('Caption generation is unavailable for this project.')
      } else {
        const finished=await startJob('transcribe',{regenerate:!captionsMissing},true)
        if(finished&&state.project.id===context.project.id){
          if(delayed.length){
            const updated=applyPromptEdits(state.project.document,state.trackId,context.time,state.project.durationMs,delayed,()=>{})
            result.applied+=updated.applied
            result.skipped.push(...updated.skipped)
            change({immediate:true})
            render()
          }
          result.generated=true
          promptUndo={project:state.project,document:before,version:state.editVersion}
          if(captionsMissing&&context.request&&/\breel\b/i.test(context.request.prompt)){
            const owner=state.project,version=state.editVersion
            try{
              await save()
              const delay=(context.requestAt??0)+6100-Date.now()
              if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay))
              if(state.project!==owner||state.editVersion!==version)return result
              const review=promptPlanSchema.parse(await api('/api/projects/'+owner.id+'/prompt-plan','POST',
                {...context.request,trackId:state.trackId}))
              const existing=new Set(plan.edits.filter(edit=>edit.kind==='asset').map(edit=>edit.id))
              const suggestions=review.edits.filter(edit=>edit.kind==='asset'&&/^(png|video|green-screen)\//.test(edit.id)&&!existing.has(edit.id))
                .slice(0,Math.max(0,10-plan.edits.length))
              const related=await promptMaterials(suggestions,owner.id)
              if(state.project===owner&&state.editVersion===version&&suggestions.length){
                const followup=applyPromptEdits(owner.document,state.trackId,context.time,owner.durationMs,suggestions,()=>{},related)
                result.applied+=followup.applied
                result.skipped.push(...followup.skipped)
                change({immediate:true})
                render()
                promptUndo={project:owner,document:before,version:state.editVersion}
              }
            } catch {
              result.skipped.push('Transcript-based asset suggestions were unavailable.')
            }
          }
        }
      }
    }
    return result
  },
  undo(){
    if(locked()||promptUndo?.project!==state.project||promptUndo?.version!==state.editVersion)
      throw new Error('The editor has changed since these prompt edits.')
    state.project.document=promptUndo.document
    promptUndo=undefined
    change({immediate:true})
    render()
    advanceAnimation()
  },
}
const editorPromptReady=import('../landing/editor-prompt.tsx').then(({mountEditorPrompt})=>mountEditorPrompt($('prompt-panel'),editorPromptBridge))
editorPromptReady.catch(()=>{$('prompt-panel').textContent='Prompt editing could not load. Refresh the editor to try again.'})
async function runInitialEdit(prompt,projectId){
  if(state.project.id!==projectId)return
  if($('prompt-panel').hidden)$('toggle-prompt-panel').click()
  try {
    const submit=await editorPromptReady
    if(state.project.id===projectId)submit(prompt)
  }catch{notice('Could not start AI editing. Reopen the prompt panel and retry.')}
}
const initialRequest = initialProject ? loadProject(initialProject) : undefined
initialRequest?.catch(() => {})
api('/api/auth/get-session', 'GET', undefined, {signal: AbortSignal.timeout(30_000)}).then(async session => {
  state.user = session?.user || null
  if (state.user) {
    void api('/api/billing', 'GET', undefined, {signal: AbortSignal.timeout(12_000)}).then(wallet => {
      if (state.user?.id === session.user.id) state.user.unlimitedCredits = Boolean(wallet?.unlimitedCredits)
    }).catch(() => {})
  }
  render()
  if (initialProject && linkedProjectId() === initialProject) await openLinkedProject(initialProject, initialRequest)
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
    else showAccount(false, showProjects, {authError:entry.get('error')})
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




