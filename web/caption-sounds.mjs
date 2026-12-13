import { captionSoundEvents, decodeSoundPcm, defaultCaptionSound, importedSound, randomCaptionClips, soundEffectEvents, soundPresets, soundSampleRate, soundSamples, soundTriggers } from '../shared/caption-sounds.mjs'
import { decodeLocalSound, localSound } from './local-media.mjs'
import { clipSlot } from './timeline-clips.mjs'
import {syncLayoutSounds, suppressLayoutSound} from '../shared/layout-sounds.mjs'
import { audioGain } from '../shared/audio-mix.mjs'
import { audioControl, paintAudioControl } from './audio-controls.mjs'

const soundCards = new Map()
const waveBar = level => '<i style="--level:' + level + '%"></i>'
function soundCard(id, asset) {
  const imported = importedSound(id)
  if (imported) return { duration: imported.duration, bars: imported.peaks.map(waveBar).join('') }
  if (asset || !soundCards.has(id)) {
    const sample = asset ? decodeLocalSound(asset.data) : soundSamples(id)
    const bars = Array.from({ length: 14 }, (_, index) => {
      const start = Math.floor(index * sample.length / 14)
      const end = Math.floor((index + 1) * sample.length / 14)
      let peak = 0
      for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(sample[i]))
      return waveBar(Math.round(14 + peak * 86))
    }).join('')
    const card = { bars, duration:Math.round(sample.length * 1000 / soundSampleRate) }
    if (asset) return card
    soundCards.set(id, card)
  }
  return soundCards.get(id)
}

export function setupCaptionSounds({ video, panel, project, track, change, repaint, locked, notice, icon, escape, lane, time, duration, seek, openEffects, audioTools }) {
  let context, timelineGain, audition, cachedTrack, events = [], cursor = 0, positioned = false
  let cachedLocalSound
  const buffers = new Map()
  const loadedSamples = new Map()
  const requests = new Map()
  function preload(id) {
    if (!importedSound(id) || loadedSamples.has(id)) return Promise.resolve()
    if (!requests.has(id)) {
      requests.set(id, fetch('/caption-audio/' + id + '.pcm').then(async response => {
        if (!response.ok) throw new Error('This sound could not load.')
        loadedSamples.set(id, decodeSoundPcm(new Uint8Array(await response.arrayBuffer())))
      }).finally(() => requests.delete(id)))
    }
    return requests.get(id)
  }
  const playing = new Set()
  const projectDocument = () => project().document
  const settings = () => projectDocument().captionSound ?? { ...defaultCaptionSound, id: 'none' }
  const library=new Map(soundPresets.map(sound=>[sound.id,sound]))
  const clips=()=>syncLayoutSounds(projectDocument())
  let selected, drag
  const active=()=>clips().find(clip=>clip.id===selected)
  const bound=value=>Math.max(0,Math.min(project().durationMs-1,Math.round(value)))
  function renderLane() {
    const rows=[]
    const total=duration()
    lane.innerHTML=[...clips()].sort((a,b)=>a.start-b.start).map(clip=>{
      const length=Math.min(soundCard(clip.sound).duration,total-clip.start)
      if (length<=0) return ''
      let row=rows.findIndex(end=>end<=clip.start)
      if (row<0) row=rows.length
      rows[row]=clip.start+length
      const label=escape(library.get(clip.sound).label)
      return clipSlot('left:'+clip.start*100/total+'%;width:'+length*100/total+'%;top:'+(5+25*row)+'px',
        '<button class="timeline-cue sound-effect-clip '+(clip.id===selected?'selected':'')+'" type="button" data-sfx-clip="'+clip.id+'" title="'+label+'">'+label+'</button>',
        'data-sfx-delete="'+clip.id+'"','Delete sound effect')
    }).join('')
    lane.closest('.timeline').style.setProperty('--sound-fx-lane-height',Math.max(34,10+25*rows.length)+'px')
  }
  function renderEffects() { renderPanel() }
  function commitEffects() {
    change()
    renderLane()
    if (panel.querySelector('[data-sfx-add]')) renderEffects()
    repaint()
  }
  panel.addEventListener('click',event=>{
    if (event.target.closest('[data-sfx-auto]') && !locked()) {
      if (!project().hasMedia || !track().cues.length) return notice('Add captions before generating timeline sound effects.')
      const sound=settings()
      const next=randomCaptionClips(track().cues,project().durationMs,sound,clips())
      if(!next.some(clip=>clip.automatic))return notice('No automatic effects were generated. Check the volume or sync setting.')
      projectDocument().soundEffects=next
      projectDocument().captionSound={...sound,id:'none'}
      selected=undefined
      unlock()
      commitEffects()
      return
    }
    const add=event.target.closest('[data-sfx-add]')
    if (!add || locked()) return
    if (!project().hasMedia) return notice('Upload a video to add a sound effect.')
    const clip={id:crypto.randomUUID(),sound:add.dataset.sfxAdd,start:bound(time()),volume:60}
    projectDocument().soundEffects=[...clips(),clip]
    selected=clip.id
    unlock()
    commitEffects()
  })
  panel.addEventListener('change',event=>{
    const field=event.target.dataset.sfxField
    const value=event.target.valueAsNumber
    const clip=active()
    if (!field || !clip || locked() || !Number.isFinite(value)) return
    if(field==='start' && clip.layoutEffectId)return
    clip[field]=field==='start'?bound(value*1000):Math.round(Math.max(0,Math.min(100,value)))
    commitEffects()
  })
  lane.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-sfx-clip]')
    if (!button || locked() || event.button!==0) return
    const clip=clips().find(item=>item.id===button.dataset.sfxClip)
    drag={pointer:event.pointerId,x:event.clientX,start:clip.start,clip,slot:button.parentElement,total:duration(),owner:project()}
    lane.setPointerCapture(event.pointerId)
  })
  lane.addEventListener('pointermove',event=>{
    if (drag?.pointer!==event.pointerId || drag.owner!==project() || locked() || !lane.clientWidth) return
    const dx=event.clientX-drag.x
    if (drag.clip.layoutEffectId || !drag.moved && Math.abs(dx)<3) return
    drag.moved=true
    drag.clip.start=bound(drag.start+dx/lane.clientWidth*drag.total)
    drag.slot.style.left=drag.clip.start*100/drag.total+'%'
  })
  function endDrag(event) {
    if (drag?.pointer!==event.pointerId) return
    const done=drag
    drag=undefined
    if (done.owner!==project()) return
    if (event.type!=='pointerup' || locked()) {
      done.clip.start=done.start
      return renderLane()
    }
    selected=done.clip.id
    if (!done.moved) seek(done.start)
    openEffects()
    if (done.moved) commitEffects()
    else renderLane()
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) lane.addEventListener(name,endDrag)
  lane.addEventListener('click',event=>{
    if (locked()) return
    const deletion=event.target.closest('[data-sfx-delete]')
    if (deletion) {
      const id=deletion.dataset.sfxDelete
      const sounds=clips()
      suppressLayoutSound(projectDocument(),sounds.find(clip=>clip.id===id))
      projectDocument().soundEffects=sounds.filter(clip=>clip.id!==id)
      if (selected===id) selected=undefined
      return commitEffects()
    }
    const button=event.target.closest('[data-sfx-clip]')
    if (!button || event.detail!==0) return
    selected=button.dataset.sfxClip
    seek(active().start)
    openEffects()
    renderLane()
  })

  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return false
      if (!context) {
        context = new Audio()
        timelineGain = context.createGain()
        timelineGain.connect(context.destination)
      }
      if (context.state === 'suspended') void context.resume().catch(() => {})
      return true
    } catch { return false }
  }
  function play(id, gain, time, output=context.destination) {
    if (id==='local' && cachedLocalSound !== projectDocument().localSound) {
      cachedLocalSound = projectDocument().localSound
      buffers.delete('local')
    }
    if (!buffers.has(id)) {
      const sample = id === 'local' ? decodeLocalSound(projectDocument().localSound.data) : loadedSamples.get(id) ?? soundSamples(id)
      const buffer = context.createBuffer(1, sample.length, soundSampleRate)
      buffer.copyToChannel(sample, 0)
      buffers.set(id, buffer)
    }
    const source = context.createBufferSource()
    const control = context.createGain()
    source.buffer = buffers.get(id)
    control.gain.value = gain
    source.connect(control).connect(output)
    source.onended = () => { source.disconnect(); control.disconnect(); playing.delete(source) }
    source.start(time)
    return source
  }
  function stop() {
    for (const source of playing) source.stop()
    playing.clear()
    positioned = false
  }
  function invalidate() {
    stop()
    cachedTrack = undefined
  }
  for (const name of ['pause','seeking','waiting','ended','ratechange','emptied']) video.addEventListener(name, stop)

  function tick(ms) {
    const mix=projectDocument().audioMix
    const gain=audioGain(mix?.effects)*audioGain(mix?.master)
    if (timelineGain && timelineGain.gain.value!==gain) timelineGain.gain.value=gain
    const activeTrack = track()
    if (activeTrack !== cachedTrack) {
      stop()
      cachedTrack = activeTrack
      const sound = settings()
      const synced = projectDocument().style.hidden || (sound.id==='local' && !projectDocument().localSound) ? [] : captionSoundEvents(activeTrack.cues, sound, project().durationMs)
      events=[...synced,...soundEffectEvents(clips())].sort((a,b)=>a.ms-b.ms)
      for (const id of new Set(events.map(event => event.id).filter(importedSound))) void preload(id).catch(() => {})
    }
    if (!events.length || context?.state !== 'running' || video.paused || video.seeking || video.readyState < 3 || video.playbackRate <= 0) return
    if (!positioned) {
      // Binary search when the playhead jumps rather than walking every word again.
      let low = 0, high = events.length
      while (low < high) {
        const mid = (low + high) >>> 1
        if (events[mid].ms < ms - 45) low = mid + 1
        else high = mid
      }
      positioned = true
      cursor = low
    }
    while (cursor < events.length && events[cursor].ms <= ms + 55 * video.playbackRate) {
      const event = events[cursor++]
      if (event.ms < ms - 55) continue
      if (importedSound(event.id) && !loadedSamples.has(event.id)) continue
      const start = context.currentTime + Math.max(.004, (event.ms - ms) / 1000 / video.playbackRate)
      playing.add(play(event.id, event.gain, start, timelineGain))
    }
  }
  function renderPanel() {
    const current = settings()
    const clip=active()
    const groups = new Map()
    const asset = projectDocument().localSound
    if (asset) groups.set('Uploaded', [{id:'local',label:asset.name}])
    for (const sound of soundPresets) {
      if (!groups.has(sound.group)) groups.set(sound.group, [])
      groups.get(sound.group).push(sound)
    }
    const pressed = id => ' aria-pressed="' + (id === current.id) + '"'
    panel.innerHTML = audioTools()+'<div class="sound-panel"><div class="sound-controls"><div class="sound-settings">' +
      '<label>Sync to<select id="caption-sound-trigger">' + soundTriggers.map(([id,label]) => '<option value="' + id + '"' + (id === current.trigger ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
      '</div>'+audioControl('sync','Caption sync',current,icon) +
      '<div class="sound-defaults"><button type="button" class="button primary" data-sfx-auto>' + icon('sparkles') + ' Auto timeline</button>' +
      '<label class="sound-upload">' + icon('upload') + ' Upload sync sound<input id="upload-caption-sound" aria-label="Upload sound" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.webm"></label></div>' +
      '<label class="sync-choice">Caption sync<select id="caption-sound-choice">'+
      [['none','Off'],['auto','Auto preview'],...(asset?[['local',asset.name]]:[]),...soundPresets.map(sound=>[sound.id,sound.label])].map(([id,label])=>'<option value="'+id+'"'+(current.id===id?' selected':'')+'>'+escape(label)+'</option>').join('')+'</select></label>'+
      (clip?(clip.layoutEffectId?'<p>Linked to the layout entrance. Move the layout to move this sound.</p>':'<label>Clip start (s)<input type="number" min="0" step=".01" data-sfx-field="start" value="'+(clip.start/1000).toFixed(3)+'"></label>')+
      audioControl('effect','Selected effect',clip,icon):'')+'</div>' +
      '<div class="sound-library">' + [...groups].map(([group,sounds]) => '<section><h3>' + group + '</h3><ul class="sound-list">' + sounds.map(({id,label}) => {
        const { bars, duration } = soundCard(id,id==='local'?asset:undefined)
        return '<li class="sound-card"><button type="button" '+(id==='local'?'data-sound-select="local"'+pressed(id):'data-sfx-add="'+id+'" title="Add at playhead"')+'>' +
          '<span class="sound-name">' + escape(label) + '</span><span class="sound-selected" aria-hidden="true">' + icon('check') + '</span>' +
          '<span class="sound-wave" aria-hidden="true">' + bars + '</span><span class="sound-duration">' + duration + ' ms</span></button>' +
          '<button type="button" class="icon sound-preview" data-sound-preview="' + id + '" aria-label="Preview ' + escape(label) + '">' + icon('play') + '</button></li>'
      }).join('') + '</ul></section>').join('') + '</div></div>'
  }
  function update(patch) {
    projectDocument().captionSound = { ...settings(), ...patch }
    change()
    repaint()
  }
  let auditionRequest = 0
  panel.addEventListener('click', async event => {
    const button = event.target.closest('[data-sound-select], [data-sound-preview]')
    if (!button || locked()) return
    if (button.dataset.soundPreview) {
      if (!unlock()) { notice('Sound preview is unavailable in this browser.'); return }
      const request = ++auditionRequest
      const previous = audition
      if (previous) {
        previous.reset()
        previous.source.stop()
      }
      if (previous?.button === button) return
      try { await preload(button.dataset.soundPreview) }
      catch (error) { if (request === auditionRequest) notice(error.message); return }
      if (request !== auditionRequest || !button.isConnected) return
      const source = play(button.dataset.soundPreview, Math.max(.24, settings().volume / 100), context.currentTime + .01)
      const label = button.getAttribute('aria-label')
      const reset = () => {
        if (audition !== active) return
        audition = undefined
        button.innerHTML = icon('play')
        button.setAttribute('aria-label', label)
        delete button.dataset.playing
      }
      const active = { source, button, reset }
      audition = active
      button.innerHTML = icon('pause')
      button.setAttribute('aria-label', label.replace('Preview ', 'Stop preview of '))
      button.dataset.playing = ''
      source.addEventListener('ended', reset)
      return
    }
    const id = button.dataset.soundSelect
    if (id !== 'none') unlock()
    update({ id })
    panel.querySelectorAll('[data-sound-select]').forEach(option => option.setAttribute('aria-pressed', option === button))
  })
  panel.addEventListener('change', async event => {
    if(event.target.id==='caption-sound-choice'&&!locked()){unlock();update({id:event.target.value})}
    if (event.target.id === 'caption-sound-trigger' && !locked()) update({ trigger: event.target.value })
    if (event.target.id !== 'upload-caption-sound' || !event.target.files[0] || locked()) return
    const document = projectDocument()
    try {
      if (!unlock()) throw new Error('Sound uploads are unavailable in this browser.')
      const asset = await localSound(event.target.files[0],context,soundSampleRate)
      if (projectDocument() !== document || locked()) return
      document.localSound = asset
      buffers.delete('local')
      update({id:'local'})
      if (panel.querySelector('.sound-panel')) renderPanel()
    } catch (error) { notice(error.message || 'Choose a supported audio file.') }
  })
  panel.addEventListener('input', event => {
    const key=event.target.dataset.audioVolume
    if (locked() || !['sync','effect'].includes(key)) return
    paintAudioControl(event.target)
    const volume=event.target.valueAsNumber
    if (key==='sync') update({volume})
    else if(active()) {
      active().volume=volume
      change()
      repaint()
    }
  })
  panel.addEventListener('click',event=>{
    const key=event.target.closest('[data-audio-mute]')?.dataset.audioMute
    if (locked() || !['sync','effect'].includes(key)) return
    if (key==='sync') {update({muted:!settings().muted});renderPanel()}
    else if(active()) {active().muted=!active().muted;commitEffects()}
    panel.querySelector('[data-audio-mute="'+key+'"]')?.focus({preventScroll:true})
  })
  return { renderPanel, renderEffects, renderLane, tick, invalidate, unlock }
}
