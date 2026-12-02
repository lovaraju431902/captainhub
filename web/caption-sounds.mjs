import { captionSoundEvents, defaultCaptionSound, soundPresets, soundSampleRate, soundSamples, soundTriggers } from '../shared/caption-sounds.mjs'

export function setupCaptionSounds({ video, panel, project, track, change, repaint, locked, notice, icon }) {
  let context, audition, cachedTrack, events = [], cursor = 0, positioned = false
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
    if (!buffers.has(id)) {
      const sample = soundSamples(id)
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
      events = projectDocument().style.hidden ? [] : captionSoundEvents(activeTrack.cues, settings(), project().durationMs)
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
    for (const sound of soundPresets) {
      if (!groups.has(sound.group)) groups.set(sound.group, [])
      groups.get(sound.group).push(sound)
    }
    const pressed = id => ' aria-pressed="' + (id === current.id) + '"'
    panel.innerHTML = '<div class="sound-panel"><div class="sound-settings">' +
      '<label>Sync to<select id="caption-sound-trigger">' + soundTriggers.map(([id,label]) => '<option value="' + id + '"' + (id === current.trigger ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
      '<label>Sound volume <output id="caption-sound-volume-value">' + current.volume + '%</output><input id="caption-sound-volume" type="range" min="0" max="100" value="' + current.volume + '"></label></div>' +
      '<div class="sound-defaults"><button type="button" class="button secondary" data-sound-select="none"' + pressed('none') + '>Off</button>' +
      '<button type="button" class="button secondary" data-sound-select="auto"' + pressed('auto') + '>' + icon('sparkles') + ' Auto</button></div>' +
      [...groups].map(([group,sounds]) => '<section><h3>' + group + '</h3><div class="sound-grid">' + sounds.map(({id,label}) =>
        '<div class="sound-card"><button type="button" data-sound-select="' + id + '"' + pressed(id) + '>' + label + '</button><button type="button" class="icon" data-sound-preview="' + id + '" aria-label="Preview ' + label + '">' + icon('play') + '</button></div>').join('') + '</div></section>').join('') + '</div>'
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
      audition?.stop()
      audition = play(button.dataset.soundPreview, Math.max(.24, settings().volume / 100), context.currentTime + .01)
      const sample = audition
      sample.addEventListener('ended', () => { if (sample === audition) audition = undefined })
      return
    }
    const id = button.dataset.soundSelect
    if (id !== 'none') unlock()
    update({ id })
    panel.querySelectorAll('[data-sound-select]').forEach(option => option.setAttribute('aria-pressed', option === button))
  })
  panel.addEventListener('change', event => {
    if (event.target.id === 'caption-sound-trigger' && !locked()) update({ trigger: event.target.value })
  })
  panel.addEventListener('input', event => {
    if (event.target.id !== 'caption-sound-volume' || locked()) return
    const volume = Number(event.target.value)
    panel.querySelector('#caption-sound-volume-value').textContent = volume + '%'
    update({ volume })
  })
  return { renderPanel, tick, invalidate, unlock }
}
