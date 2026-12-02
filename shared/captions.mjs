import { z } from 'zod'
import { presetIds, styleFields, typefaces } from './styles.mjs'
import { effectIds } from './video-effects.mjs'
import { entrances, exits } from './caption-transitions.mjs'
import { regionalLanguages } from './regional.mjs'
import { soundIds, soundTriggers } from './caption-sounds.mjs'
export { defaultStyle, typefaces } from './styles.mjs'

const color = z.string().regex(/^#[0-9a-f]{6}$/i)
export const languages = [
  ['Tenglish', 'Telugu-English code-mixing in Latin script (Tenglish)'],
  ['Tamil-English', 'Tamil-English code-mixing in Latin script (Tanglish / Tamil-English)'],
  ['Hinglish', 'Hindi-English code-mixing in Latin script (Hinglish)'],
  ['Kanglish', 'Kannada-English code-mixing in Latin script (Kanglish)'],
  ['Manglish', 'Malayalam-English code-mixing in Latin script (Manglish)'],
  ['Benglish', 'Bengali-English code-mixing in Latin script (Benglish)'],
  ['English', 'English'],
  ...regionalLanguages.map(([,name,script]) => [name, name + ' in ' + (script === 'Oriya' ? 'Odia' : script === 'Nastaliq Urdu' ? 'its Perso-Arabic' : script) + ' script']),
  ['Spanish', 'Spanish'], ['French', 'French'], ['Arabic', 'Arabic'], ['German', 'German'],
  ['Japanese', 'Japanese'], ['Korean', 'Korean'], ['Chinese', 'Simplified Chinese'], ['Portuguese', 'Portuguese'],
]
export const romanizedAudio = {
  Tenglish: 'te', 'Tamil-English': 'ta', Hinglish: 'hi',
  Kanglish: 'kn', Manglish: 'ml', Benglish: 'bn',
}
export const styleSchema = z.object({
  color, highlight: color, backdrop: color, box: z.boolean(), size: z.number().min(1.5).max(22),
  font: z.enum(typefaces), bold: z.boolean(), outline: z.boolean(), uppercase: z.boolean(),
  preset: z.enum(presetIds).optional(), overrides: z.array(z.enum(styleFields)).max(styleFields.length).optional(),
  transition: z.enum(['fade', 'rise', 'zoom']).optional(),
  motion: z.enum(['pulse', 'float']).optional(),
  background: z.enum(['none', 'solid']).optional(),
  effect: z.enum(['outline', 'glow']).optional(),
  hidden: z.boolean().optional(),
  scale: z.number().int().min(50).max(250).optional(),
  caseMode: z.enum(['original', 'lower', 'upper', 'title']).optional(),
  lines: z.number().int().min(1).max(3).optional(),
  lineTypography: z.array(z.object({
    font: z.enum(typefaces).optional(),
    scale: z.number().int().min(50).max(200).optional(),
    caseMode: z.enum(['original', 'lower', 'upper', 'title']).optional(),
  }).nullable()).max(2).optional(),
})
const time = z.number().int().min(0).max(86_400_000)
export const cueSchema = z.object({
  id: z.string().min(1).max(64), start: time, end: time,
  x: z.number().min(0).max(100), y: z.number().min(0).max(100),
  positionOverride: z.boolean().optional(),
  transitions: z.object({
    in: z.enum(entrances.map(([id]) => id)),
    out: z.enum(exits.map(([id]) => id)),
    word: z.boolean(),
  }).optional(),
  words: z.array(z.object({ text: z.string().min(1).max(300), marked: z.boolean(), color: color.optional(), start: time.optional(), end: time.optional() })).min(1).max(120),
}).refine(cue => cue.end > cue.start, 'End must be after start')
export const documentSchema = z.object({
  style: styleSchema,
  captionSound: z.object({
    id: z.enum(soundIds), trigger: z.enum(soundTriggers.map(([id]) => id)), volume: z.number().int().min(0).max(100),
  }).optional(),
  videoEffects: z.array(z.object({
    id: z.string().uuid(), type: z.enum(effectIds), start: time, end: time,
  }).refine(clip => clip.end > clip.start, 'End must be after start')).max(80).optional(),
  tracks: z.array(z.object({ id: z.string().min(1).max(64), label: z.string().min(1).max(100), cues: z.array(cueSchema).max(1500) })).min(1).max(12),
}).superRefine((document, ctx) => {
  if (new Set(document.tracks.map(track => track.id)).size !== document.tracks.length) {
    ctx.addIssue({ code: 'custom', message: 'Track IDs must be unique.' })
  }
  for (const track of document.tracks) {
    if (new Set(track.cues.map(cue => cue.id)).size !== track.cues.length) {
      ctx.addIssue({ code: 'custom', message: 'Caption IDs must be unique.' })
    }
  }
})
export function wordsFromText(text, previous = []) {
  const tokens = text.trim().match(/\S+|\n/gu) || []
  const aligned = tokens.length === previous.length
  return tokens.map((token, i) => {
    const prior = aligned ? previous[i] : previous.find(word => word.text === token)
    return { ...prior, text: token, marked: prior?.marked ?? false }
  })
}
export const cueText = cue => cue.words.map(word => word.text).join(' ').replace(/ *\n */g, '\n')
export function makeCue(text, start, end, position = { x: 50, y: 76 }) {
  return { id: crypto.randomUUID(), start, end, ...position, words: wordsFromText(text) }
}
export const ordered = cues => [...cues].sort((a, b) => a.start - b.start || a.end - b.end)
function srtTime(ms) {
  return new Date(ms).toISOString().slice(11, 23).replace('.', ',')
}
export const toSrt = cues => ordered(cues).map((cue, index) => `${index + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cueText(cue)}\n`).join('\n')
export function fromSrt(text) {
  const timestamp = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/
  const parseTime = value => {
    const [, hours, minutes, seconds, ms] = value.match(timestamp) || []
    return +hours * 3600000 + +minutes * 60000 + +seconds * 1000 + +ms
  }
  return text.replace(/^\uFEFF/, '').trim().split(/\r?\n\s*\r?\n/).map(block => {
    const lines = block.split(/\r?\n/)
    const line = lines.findIndex(value => value.includes('-->'))
    if (line < 0) throw new Error('A subtitle block is missing a timing line.')
    const [start, end] = lines[line].trim().split(/\s+-->\s+/)
    const cue = makeCue(lines.slice(line + 1).join('\n'), parseTime(start), parseTime(end?.split(/\s/)[0] || ''))
    if (!cueSchema.safeParse(cue).success) throw new Error('An imported subtitle has invalid timing or text.')
    return cue
  })
}

