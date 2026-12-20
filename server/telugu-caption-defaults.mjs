import {catalog, defaultStyle} from '../shared/styles.mjs'

const goldenPunch = catalog.find(({id}) => id === 'golden-punch').style
const featherRise = {in:'none', out:'none', word:true, wordEffect:'letter-feather'}

export function withTeluguCaptionDefault(document, language) {
  if (!['te','telugu'].includes(language?.toLowerCase()) ||
      document.tracks.some(track => track.cues.length)) return document
  // Respect a template or appearance chosen before generating captions.
  if (!Object.keys(document.style).every(key => document.style[key] === defaultStyle[key])) return document
  return {...document, style:{...goldenPunch, font:'Suguna', overrides:['font']}}
}

export function teluguCaptionTransitions(cues) {
  return cues.map(cue => ({...cue, transitions:{...featherRise}}))
}
