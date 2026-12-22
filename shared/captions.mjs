import { shapeOptions } from './layer-artwork.mjs'
import {pngMotionPresets} from './png-motion-presets.mjs'
import { z } from 'zod'
import { presetIds, styleFields, typefaces } from './styles.mjs'
import { effectEnter, effectExit, effectIds } from './video-effects.mjs'
import { entrances, exits, letterAnimations, wordAnimations } from './caption-transitions.mjs'
import { regionalLanguages } from './regional.mjs'
import { effectSoundIds, soundIds, soundTriggers } from './caption-sounds.mjs'
import { canvasBackgrounds, isRaster } from './canvas-backgrounds.mjs'
import { imageEffects, textBackgrounds } from './overlay-styles.mjs'
import { groupCameraModes } from './overlay-motion.mjs'
import { voiceEffectIds } from './voice-effects.mjs'
import { referenceDesignSchema } from './reference-design.mjs'
export { defaultStyle, typefaces } from './styles.mjs'

const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const chromaColors = z.array(z.object({color,tolerance:z.number().int().min(1).max(100),softness:z.number().int().min(0).max(100)})).max(8)
const assetName = z.string().min(1).max(100)
const binary = max => z.string().min(4).max(max).regex(/^[A-Za-z0-9+/]+={0,2}$/)
const fontAsset = z.object({name:assetName,id:z.string().uuid(),data:binary(1_400_000)})
const imageAsset = z.object({ name:assetName, data:z.string().max(650_000).refine(isRaster),
  width:z.number().int().min(1).max(960).optional(),height:z.number().int().min(1).max(960).optional() })
const regionalEnglishNames = { te:'Tenglish', ta:'Tamil-English', hi:'Hinglish', kn:'Kanglish', ml:'Manglish', bn:'Benglish' }
const regionalEnglish = regionalLanguages.map(([code, language]) =>
  [regionalEnglishNames[code] || language + '-English', code, language])
export const romanizedAudio = { ...Object.fromEntries(regionalEnglish.map(([name, code]) => [name, code])), Tanglish: 'ta' }
export const offlineRomanization = new Set(['te','hi','ta','bn','mr','ur','gu','kn','ml','or','pa'])
export const languages = [
  ...regionalEnglish.map(([name, , language]) => [name, language + ' in everyday Latin spelling, preserving spoken English words']),
  ['English', 'English'],
  ...regionalLanguages.map(([,name,script]) => [name, name + ' in ' + (script === 'Oriya' ? 'Odia' : script === 'Nastaliq Urdu' ? 'its Perso-Arabic' : script) + ' script']),
  ['Spanish', 'Spanish'], ['French', 'French'], ['Arabic', 'Arabic'], ['German', 'German'],
  ['Japanese', 'Japanese'], ['Korean', 'Korean'], ['Chinese', 'Simplified Chinese'], ['Portuguese', 'Portuguese'],
]
export const styleSchema = z.object({
  color, highlight: color, backdrop: color, box: z.boolean(), size: z.number().min(1.5).max(22),
  font: z.enum(typefaces), bold: z.boolean(), outline: z.boolean(), uppercase: z.boolean(),
  preset: z.enum(presetIds).optional(), overrides: z.array(z.enum(styleFields)).max(styleFields.length).optional(),
  transition: z.enum(['fade', 'rise', 'zoom']).optional(),
  motion: z.enum(['pulse', 'float']).optional(),
  background: z.enum(['none', 'solid']).optional(),
  boxWidth: z.number().int().min(50).max(250).optional(),
  boxHeight: z.number().int().min(50).max(250).optional(),
  boxBorder: color.optional(),
  effect: z.enum(['outline', 'glow']).optional(),
  hidden: z.boolean().optional(),
  referenceDesign:referenceDesignSchema.optional(),
  referenceName:z.string().trim().min(1).max(40).optional(),
  scale: z.number().int().min(50).max(250).optional(),
  caseMode: z.enum(['original', 'lower', 'upper', 'title']).optional(),
  lines: z.number().int().min(1).max(3).optional(),
  glowColor: color.optional(),
  glowOpacity: z.number().min(0).max(100).optional(),
  glowRange: z.number().min(0).max(100).optional(),
  glowDistance: z.number().min(-100).max(100).optional(),
  wordSpacing: z.number().int().min(25).max(250).optional(),
  lineSpacing: z.number().int().min(60).max(220).optional(),
  uploadedFont:fontAsset.optional(),
  uploadedFonts:z.array(fontAsset).max(12).refine(fonts=>fonts.reduce((size,font)=>size+font.data.length,0)<=3_500_000).optional(),
  uploadedFontId:z.string().uuid().optional(),
  useUploadedFont:z.boolean().optional(),
  lineTypography: z.array(z.object({
    font: z.enum(typefaces).optional(),
    useUploadedFont:z.boolean().optional(),
    uploadedFontId:z.string().uuid().optional(),
    scale: z.number().int().min(50).max(200).optional(),
    caseMode: z.enum(['original', 'lower', 'upper', 'title']).optional(),
  }).nullable()).max(3).optional(),
})
const time = z.number().int().min(0).max(86_400_000)
const timelineAsset = z.object({id:z.string().uuid(),assetId:z.string().uuid(),name:assetName,start:time,end:time,sourceStart:time})
const percent = z.number().min(0).max(100)
const overlayDepth = z.object({
  x:z.number().min(-100).max(100),y:z.number().min(-100).max(100),z:z.number().min(-100).max(100),
  tiltX:z.number().min(-65).max(65),tiltY:z.number().min(-65).max(65),rotation:z.number().min(-180).max(180),
  zoom:z.number().min(25).max(250),parallax:percent,
}).partial()
const feather = z.object({
  top:z.boolean().optional(),bottom:z.boolean().optional(),left:z.boolean().optional(),right:z.boolean().optional(),
  color:color.optional(),intensity:percent.optional(),distance:percent.max(50).optional(),
}).optional()
const rotation=z.number().min(-180).max(180).optional()
const audioLevel = z.object({volume:percent.optional(),muted:z.boolean().optional()})
export const timelineMediaSchema = z.discriminatedUnion('kind',[
  timelineAsset.extend({...audioLevel.shape,kind:z.literal('video'),x:percent,y:percent,width:percent.min(5),height:percent.min(5),
    scale:z.number().min(25).max(200),fit:z.enum(['cover','contain','stretch']),
    rotation,lockAspect:z.boolean().optional(),feather,backing:z.enum(['float','color','layout']).optional(),backingColor:color.optional(),
    radius:z.number().min(0).max(45).optional(),backdropMode:z.enum(['card','split','subject','overlay']).optional(),opacity:percent.optional(),
    replacementAssetId:z.string().uuid().optional(),
    effects:z.array(z.enum(effectIds)).max(effectIds.length),tintColor:color.optional(),tintOpacity:percent.optional(),chromaColors:chromaColors.optional(),vignetteColor:color.optional()}),
  timelineAsset.extend({kind:z.literal('music'),volume:percent,muted:z.boolean().optional()}),
]).refine(clip=>clip.end>clip.start,'Invalid timeline clip')
const captionAppearance = styleSchema.pick({color:true,highlight:true,backdrop:true,box:true,font:true,bold:true,outline:true,
  scale:true,caseMode:true,lines:true,hidden:true,useUploadedFont:true,uploadedFontId:true,lineTypography:true,
  boxWidth:true,boxHeight:true,boxBorder:true,wordSpacing:true,lineSpacing:true,glowColor:true,glowOpacity:true,glowRange:true,glowDistance:true}).partial().extend({
  lines:styleSchema.shape.lines.nullable(),
  font:styleSchema.shape.font.nullable().optional(),
  uploadedFontId:styleSchema.shape.uploadedFontId.nullable(),
})
export const cueSchema = z.object({
  id: z.string().min(1).max(64), start: time, end: time,
  template: z.enum(['clean', ...presetIds]).optional(),
  appearance: captionAppearance.optional(),
  x: z.number().min(0).max(100), y: z.number().min(0).max(100),
  positionOverride: z.boolean().optional(),
  transitions: z.object({
    in: z.enum(entrances.map(([id]) => id)),
    out: z.enum(exits.map(([id]) => id)),
    word: z.boolean(),
    wordEffect: z.enum([...wordAnimations,...letterAnimations].map(([id]) => id)).optional(),
  }).optional(),
  words: z.array(z.object({ text: z.string().min(1).max(300), marked: z.boolean(), color: color.optional(), font:z.enum(typefaces).optional(), start: time.optional(), end: time.optional() })).min(1).max(120),
}).refine(cue => cue.end > cue.start, 'End must be after start')
export const documentSchema = z.object({
  style: styleSchema,
  voiceEffects:z.object({...Object.fromEntries(voiceEffectIds.map(id=>[id,z.boolean().optional()])),
    reduction:z.number().int().min(3).max(30).optional(),strength:z.partialRecord(z.enum(voiceEffectIds),percent).optional()}).optional(),
  audioMix:z.object({master:audioLevel.optional(),original:audioLevel.optional(),video:audioLevel.optional(),
    music:audioLevel.optional(),effects:audioLevel.optional()}).optional(),
  thumbnail:z.object({image:imageAsset,duration:z.number().int().min(250).max(15000)}).optional(),
  captionSound: z.object({
    id: z.enum([...soundIds,'local']), trigger: z.enum(soundTriggers.map(([id]) => id)), volume: z.number().int().min(0).max(100),muted:z.boolean().optional(),
  }).optional(),
  localSound:z.object({name:assetName,data:binary(256_000)}).optional(),
  soundEffects:z.array(z.object({id:z.string().uuid(),sound:z.enum(effectSoundIds),start:time,volume:z.number().int().min(0).max(100),muted:z.boolean().optional(),automatic:z.boolean().optional(),layoutEffectId:z.string().uuid().optional()})).optional(),
  timelineMedia:z.array(timelineMediaSchema).max(24).refine(clips=>new Set(clips.map(clip=>clip.id)).size===clips.length,'Timeline clips must be unique').optional(),
  canvas:z.object({
    background:z.enum(canvasBackgrounds.map(item=>item.id)).optional(),
    color:color.optional(),
    backgroundImage:imageAsset.optional(),
    backgrounds:z.array(z.object({id:z.string().uuid(),start:time,end:time,
      background:z.enum(canvasBackgrounds.map(item=>item.id)).optional(),image:imageAsset.optional(),color:color.optional(),
      placement:z.enum(['frame','overlay']).optional(),opacity:percent.optional(),
    }).refine(clip=>clip.end>clip.start && Boolean(clip.background||clip.image),'Invalid background clip')).max(20)
      .refine(clips=>clips.reduce((size,clip)=>size+(clip.image?.data.length??0),0)<=1_000_000,'Background images exceed the project limit').optional(),
    overlay:imageAsset.extend({x:z.number().min(0).max(100),y:z.number().min(0).max(100),size:z.number().min(5).max(100)}).optional(),
    overlayGroups:z.array(z.object({id:z.string().uuid(),transform:overlayDepth,
      camera:z.enum(groupCameraModes.map(([id])=>id)).optional(),cameraMs:z.number().int().min(150).max(1200).optional()})).max(24).optional(),
    overlays:z.array(z.object({
      id:z.string().uuid(), kind:z.enum(['image','text','shape']),belowVideo:z.boolean().optional(),shape:z.enum(shapeOptions.map(([id])=>id)).optional(),rotation,feather,image:imageAsset.optional(), text:z.string().trim().min(1).max(300).optional(),
      start:time,end:time,x:z.number().min(0).max(100),y:z.number().min(0).max(100),size:z.number().min(3).max(100),color:color.optional(),
      font:z.enum([...typefaces,'uploaded']).optional(),
      fontId:z.string().uuid().optional(),
      widthScale:z.number().int().min(25).max(300).optional(),heightScale:z.number().int().min(25).max(300).optional(),
      textBackground:z.enum(textBackgrounds.map(item=>item.id)).optional(),
      template:z.enum(presetIds).optional(),
      templateColor:color.optional(),templateAccent:color.optional(),countMs:z.number().int().min(1000).max(2000).optional(),
      depth:overlayDepth.optional(),groupId:z.string().uuid().optional(),
      behindPerson:z.boolean().optional(),
      motionPositions:z.array(z.object({ms:time,x:z.number().min(0).max(100),y:z.number().min(0).max(100),scale:z.number().min(10).max(250).optional(),rotation:z.number().min(-180).max(180).optional(),opacity:z.number().min(0).max(100).optional()})).max(120).optional(),
      motionPreset:z.enum(Object.keys(pngMotionPresets)).optional(),
      motionDuration:z.number().int().min(150).max(10000).optional(),
      motionIntensity:z.number().int().min(0).max(150).optional(),
      motionEase:z.enum(['linear','ease-in','ease-out','ease-in-out']).optional(),
      imageEffect:z.enum(imageEffects.map(([id])=>id)).optional(),
      in:z.enum(entrances.map(([id])=>id)),out:z.enum(exits.map(([id])=>id)),
    }).refine(item=>item.end>item.start && (item.kind==='image' ? Boolean(item.image) : item.kind==='shape' ? Boolean(item.shape) : Boolean(item.text)),'Invalid overlay')).max(24)
      .refine(items=>items.reduce((size,item)=>size+(item.image?.data.length||0),0)<=2_000_000,'Overlay images are too large together.').optional(),
  }).optional(),
  videoEffects: z.array(z.object({
    id: z.string().uuid(), type: z.enum(effectIds), start: time, end: time,
    backgroundColor:color.optional(), backgroundAssetId:z.string().uuid().optional(), tintColor:color.optional(),tintOpacity:percent.optional(),
    layoutWidth:z.number().min(15).max(100).optional(),layoutHeight:z.number().min(15).max(100).optional(),layoutBorder:color.optional(),
    blurStrength:percent.optional(),entranceSound:z.enum(effectSoundIds).optional(),layoutSoundOff:z.boolean().optional(),radius:z.number().min(0).max(45).optional(),
    chromaColors:chromaColors.optional(),vignetteColor:color.optional(),x:percent.optional(),y:percent.optional(),
    enter:z.enum(effectEnter.map(([id])=>id)).optional(),exit:z.enum(effectExit.map(([id])=>id)).optional(),
  }).refine(clip => clip.end > clip.start, 'End must be after start')).optional(),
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
export function makeCue(text, start, end, position = { x: 50, y: 50 }) {
  return { id: crypto.randomUUID(), start, end, ...position, words: wordsFromText(text) }
}
export const ordered = cues => [...cues].sort((a, b) => a.start - b.start || a.end - b.end)
function srtTime(ms) {
  return new Date(ms).toISOString().slice(11, 23).replace('.', ',')
}
export const toVtt = cues => 'WEBVTT\n\n'+ordered(cues).map(cue => {
  const timestamp=ms=>srtTime(ms).replace(',','.')
  const content=cueText(cue).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return timestamp(cue.start)+' --> '+timestamp(cue.end)+'\n'+content+'\n'
}).join('\n')
export const toSrt = cues => ordered(cues).map((cue, index) => `${index + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cueText(cue)}\n`).join('\n')
export function fromSrt(text) {
  const timestamp = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/
  const parseTime = value => {
    const [, hours, minutes, seconds, ms] = value.match(timestamp) || []
    return +hours * 3600000 + +minutes * 60000 + +seconds * 1000 + +ms
  }
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []
  return normalized.split(/\n[ \t]*\n|\n(?=\d+[ \t]*\n\d{2}:\d{2}:\d{2}[,.]\d{3}[ \t]*-->)/).map(block => {
    const lines = block.split(/\r?\n/)
    const line = lines.findIndex(value => value.includes('-->'))
    if (line < 0) throw new Error('A subtitle block is missing a timing line.')
    const [start, end] = lines[line].trim().split(/\s*-->\s*/)
    const cue = makeCue(lines.slice(line + 1).join('\n').replace(/<\/?(?:b|i|u|font)(?:\s[^>]*)?>/gi, ''), parseTime(start), parseTime(end?.split(/\s/)[0] || ''))
    if (!cueSchema.safeParse(cue).success) throw new Error('An imported subtitle has invalid timing or text.')
    return cue
  })
}

