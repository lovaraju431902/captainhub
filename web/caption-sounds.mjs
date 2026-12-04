import { captionSoundEvents, defaultCaptionSound, soundPresets, soundSampleRate, soundSamples, soundTriggers } from '../shared/caption-sounds.mjs'
import { decodeLocalSound, localSound } from './local-media.mjs'

const soundCards = new Map()
function soundCard(id, asset) {
  if (asset || !soundCards.has(id)) {
    const sample = asset ? decodeLocalSound(asset.data) : soundSamples(id)
    const bars = Array.from({ length: 14 }, (_, index) => {
      const start = Math.floor(index * sample.length / 14)
      const end = Math.floor((index + 1) * sample.length / 14)
      let peak = 0
      for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(sample[i]))
      return '<i style="--level:' + Math.round(14 + peak * 86) + '%"></i>'
    }).join('')
    const card = { bars, duration:Math.round(sample.length * 1000 / soundSampleRate) }
    if (asset) return card
    soundCards.set(id, card)
  }
  return soundCards.get(id)
}

export function setupCaptionSounds({ video, panel, project, track, change, repaint, locked, notice, icon, escape }) {
  let context, audition, cachedTrack, events = [], cursor = 0, positioned = false
  let cachedLocalSound
  const buffers = new Map()
  const playing = new Set()
  const projectDocument = () => project().document
  const settings = () => projectDocument().captionSound ?? { ...defaultCaptionSound, id: 'none' }

  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return false
      context ??= new Audio()
      if (context.state === 'suspended') void context.resume().catch(() => {})
      return true
    } catch { return false }
  }
  function play(id, gain, time) {
    if (id==='local' && cachedLocalSound !== projectDocument().localSound) {
      cachedLocalSound = projectDocument().localSound
      buffers.delete('local')
    }
    if (!buffers.has(id)) {
      const sample = id === 'local' ? decodeLocalSound(projectDocument().localSound.data) : soundSamples(id)
      const buffer = context.createBuffer(1, sample.length, soundSampleRate)
      buffer.copyToChannel(sample, 0)
      buffers.set(id, buffer)
    }
    const source = context.createBufferSource()
    const control = context.createGain()
    source.buffer = buffers.get(id)
    control.gain.value = gain
    source.connect(control).connect(context.destination)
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
  for (const name of ['pause','seeking','waiting','ended','ratechange','volumechange','emptied']) video.addEventListener(name, stop)

  function tick(ms) {
    const activeTrack = track()
    if (activeTrack !== cachedTrack) {
      stop()
      cachedTrack = activeTrack
      const sound = settings()
      events = projectDocument().style.hidden || (sound.id==='local' && !projectDocument().localSound) ? [] : captionSoundEvents(activeTrack.cues, sound, project().durationMs)
    }
    if (!events.length || context?.state !== 'running' || video.paused || video.seeking || video.muted || !video.volume || video.readyState < 3 || video.playbackRate <= 0) return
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
      const start = context.currentTime + Math.max(.004, (event.ms - ms) / 1000 / video.playbackRate)
      playing.add(play(event.id, event.gain * video.volume, start))
    }
  }
  function renderPanel() {
    const current = settings()
    const groups = new Map()
    const asset = projectDocument().localSound
    if (asset) groups.set('Uploaded', [{id:'local',label:asset.name}])
    for (const sound of soundPresets) {
      if (!groups.has(sound.group)) groups.set(sound.group, [])
      groups.get(sound.group).push(sound)
    }
    const pressed = id => ' aria-pressed="' + (id === current.id) + '"'
    panel.innerHTML = '<div class="sound-panel"><div class="sound-controls"><div class="sound-settings">' +
      '<label>Sync to<select id="caption-sound-trigger">' + soundTriggers.map(([id,label]) => '<option value="' + id + '"' + (id === current.trigger ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
      '<label>Sound volume <output id="caption-sound-volume-value">' + current.volume + '%</output><input id="caption-sound-volume" type="range" min="0" max="100" value="' + current.volume + '"></label></div>' +
      '<div class="sound-defaults"><button type="button" class="button secondary" data-sound-select="none"' + pressed('none') + '>Off</button>' +
      '<button type="button" class="button secondary" data-sound-select="auto"' + pressed('auto') + '>' + icon('sparkles') + ' Auto</button>' +
      '<label class="sound-upload">' + icon('upload') + ' Upload sound<input id="upload-caption-sound" aria-label="Upload sound" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.webm"></label></div></div>' +
      '<div class="sound-library">' + [...groups].map(([group,sounds]) => '<section><h3>' + group + '</h3><ul class="sound-list">' + sounds.map(({id,label}) => {
        const { bars, duration } = soundCard(id,id==='local'?asset:undefined)
        return '<li class="sound-card"><button type="button" data-sound-select="' + id + '"' + pressed(id) + '>' +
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
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-sound-select], [data-sound-preview]')
    if (!button || locked()) return
    if (button.dataset.soundPreview) {
      if (!unlock()) { notice('Sound preview is unavailable in this browser.'); return }
      const previous = audition
      if (previous) {
        previous.reset()
        previous.source.stop()
      }
      if (previous?.button === button) return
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
    if (event.target.id !== 'caption-sound-volume' || locked()) return
    const volume = Number(event.target.value)
    panel.querySelector('#caption-sound-volume-value').textContent = volume + '%'
    update({ volume })
  })
  return { renderPanel, tick, invalidate, unlock }
}
