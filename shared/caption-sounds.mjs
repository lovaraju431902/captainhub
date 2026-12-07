import { timedWords } from './styles.mjs'
import { importedSounds } from './imported-caption-sounds.mjs'

export const soundSampleRate = 24000
export const defaultCaptionSound = Object.freeze({ id: 'auto', trigger: 'caption', volume: 22 })
export const soundTriggers = [['caption', 'Each caption'], ['word', 'Each word'], ['highlight', 'Highlighted words']]

// Duration (ms), oscillator sweeps [start Hz, end Hz, gain], noise gain, and attack fraction.
const sounds = [
  ['soft-tap', 'Soft Tap', 'Taps', 80, [[420,220,.72],[850,360,.16]], .16, .075],
  ['paper-tick', 'Paper Tick', 'Taps', 65, [[1560,860,.19]], .43, .04],
  ['silk-click', 'Silk Click', 'Taps', 78, [[1260,710,.55]], .10, .065],
  ['wood-tap', 'Wood Tap', 'Taps', 95, [[680,390,.56],[205,154,.38]], .08, .055],
  ['glass-click', 'Glass Click', 'Taps', 132, [[1870,1830,.44],[2520,2400,.17]], .024, .04],
  ['velvet-pop', 'Velvet Pop', 'Pops', 105, [[410,140,.82],[845,360,.13]], .042, .08],
  ['bubble-pop', 'Bubble Pop', 'Pops', 112, [[243,650,.78]], .032, .09],
  ['mini-pop', 'Mini Pop', 'Pops', 70, [[930,290,.73]], .10, .055],
  ['muted-pluck', 'Muted Pluck', 'Pops', 132, [[352,329,.61],[710,680,.25]], .05, .06],
  ['rubber-pop', 'Rubber Pop', 'Pops', 125, [[265,119,.67],[505,268,.26]], .051, .12],
  ['soft-glide', 'Soft Glide', 'Whooshes', 195, [[420,730,.09]], .67, .51],
  ['airy-rise', 'Airy Rise', 'Whooshes', 230, [[370,950,.14]], .73, .67],
  ['satin-sweep', 'Satin Sweep', 'Whooshes', 176, [[650,180,.11]], .74, .36],
  ['micro-whoosh', 'Micro Whoosh', 'Whooshes', 118, [[500,940,.09]], .67, .37],
  ['reverse-air', 'Reverse Air', 'Whooshes', 246, [[290,740,.20]], .72, .85],
  ['warm-hit', 'Warm Hit', 'Accents', 173, [[142,55,.77],[410,133,.16]], .10, .061],
  ['low-thump', 'Low Thump', 'Accents', 192, [[98,41,.93]], .059, .08],
  ['tiny-chime', 'Tiny Chime', 'Accents', 225, [[880,880,.60],[1320,1320,.22]], .009, .035],
  ['crystal-ding', 'Crystal Ding', 'Accents', 270, [[1308,1308,.49],[1962,1962,.24]], .008, .035],
  ['subtle-spark', 'Subtle Spark', 'Accents', 157, [[1120,2180,.36],[632,920,.15]], .26, .32],
]
export const soundPresets = [...importedSounds, ...sounds].map(([id, label, group]) => ({ id, label, group }))
export const soundIds = ['none', 'auto', ...soundPresets.map(sound => sound.id)]
export const effectSoundIds = soundPresets.map(sound=>sound.id)
export const soundEffectEvents = (clips = []) => clips.filter(clip=>!clip.muted && clip.volume>0)
  .map(clip=>({id:clip.sound,ms:clip.start,gain:clip.volume/100})).sort((a,b)=>a.ms-b.ms)
const recipes = new Map(sounds.map(sound => [sound[0], sound.slice(3)]))
const imported = new Map(importedSounds.map(([id, , , pcm]) => [id, pcm]))
const samples = new Map()

export function soundSamples(id) {
  if (samples.has(id)) return samples.get(id)
  if (imported.has(id)) {
    const bytes = atob(imported.get(id))
    const signal = new Float32Array(bytes.length / 2)
    for (let i = 0; i < signal.length; i++) {
      const value = bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1) << 8)
      signal[i] = (value < 32768 ? value : value-65536) / 32768
    }
    samples.set(id, signal)
    return signal
  }
  const [ms, tones, noise, attack] = recipes.get(id)
  const signal = new Float32Array(Math.round(ms * soundSampleRate / 1000))
  let random = 92821, low = 0
  for (let i = 0; i < signal.length; i++) {
    const t = i / (signal.length - 1)
    const seconds = i / soundSampleRate
    const envelope = t < attack ? Math.sin(Math.PI * t / (2 * attack)) ** 2 : (1 - (t - attack) / (1 - attack)) ** 2.6
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    const white = random / 2147483648 - 1
    low += (.12 + .45 * t) * (white - low)
    let value = noise * (noise > .45 ? low * 1.7 : (white - low) * .72)
    for (const [from, to, gain] of tones) {
      value += gain * Math.sin(2 * Math.PI * seconds * (from + (to - from) * t / 2))
    }
    signal[i] = Math.tanh(value * 1.06) * envelope * .88
  }
  samples.set(id, signal)
  return signal
}

const isPrice = text => /(?:[$₹€£]\s*\d|\d[\d,.]*\s*%)/u.test(text)
const isHighlighted = word => Boolean(word.emphasis || word.color || isPrice(word.text))

export function captionSoundEvents(cues, settings, durationMs) {
  if (!settings || settings.id === 'none' || settings.muted || !settings.volume) return []
  const events = []
  for (const cue of cues) {
    const words = timedWords(cue).filter(word => /[\p{L}\p{N}]/u.test(word.text))
    if (!words.length) continue
    const targets = settings.trigger === 'caption' ? [{
      text: words.map(word => word.text).join(' '), startMs: cue.start,
      emphasis: words.some(isHighlighted),
    }] : settings.trigger === 'highlight' ? words.filter(isHighlighted) : words
    for (const word of targets) {
      if (word.startMs >= durationMs) continue
      const id = settings.id === 'auto' ? isPrice(word.text) ? 'warm-hit' : isHighlighted(word) ? 'velvet-pop'
        : settings.trigger === 'caption' && words.length >= 7 ? 'soft-glide' : 'soft-tap' : settings.id
      const gain = settings.volume / 100 * (settings.trigger === 'word' && !isHighlighted(word) ? .58 : 1)
      events.push({ ms: word.startMs, id, gain })
    }
  }
  events.sort((a,b) => a.ms - b.ms || b.gain - a.gain)
  let last = -Infinity
  return events.filter(event => {
    if (event.ms - last < 45) return false
    last = event.ms
    return true
  })
}

export function randomCaptionClips(cues,durationMs,settings=defaultCaptionSound,existing=[]) {
  const manual=existing.filter(clip=>!clip.automatic)
  const variety=['soft-tap','silk-click','mini-pop','muted-pluck','micro-whoosh','soft-glide']
  const events=captionSoundEvents(cues,{...settings,id:'auto',muted:false},durationMs)
  const limit=Math.max(0,80-manual.length)
  const selected=events.length<=limit ? events : Array.from({length:limit},(_,index)=>events[Math.round(index*(events.length-1)/Math.max(1,limit-1))])
  return [...manual,...selected.map(event=>({
    id:crypto.randomUUID(),start:event.ms,volume:Math.round(event.gain*100),automatic:true,
    sound:['warm-hit','velvet-pop'].includes(event.id) ? event.id : variety[Math.floor(Math.random()*variety.length)],
  }))]
}
