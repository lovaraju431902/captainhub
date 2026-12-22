import accent from '../styles/accent.json' with { type: 'json' }
import billboard from '../styles/billboard.json' with { type: 'json' }
import block from '../styles/block.json' with { type: 'json' }
import bottom from '../styles/bottom.json' with { type: 'json' }
import cards from '../styles/cards.json' with { type: 'json' }
import chalkline from '../styles/chalkline.json' with { type: 'json' }
import chip from '../styles/chip.json' with { type: 'json' }
import cinema from '../styles/cinema.json' with { type: 'json' }
import cover from '../styles/cover.json' with { type: 'json' }
import downbeat from '../styles/downbeat.json' with { type: 'json' }
import duo from '../styles/duo.json' with { type: 'json' }
import editorial from '../styles/editorial.json' with { type: 'json' }
import flip from '../styles/flip.json' with { type: 'json' }
import glass from '../styles/glass.json' with { type: 'json' }
import glide from '../styles/glide.json' with { type: 'json' }
import haiku from '../styles/haiku.json' with { type: 'json' }
import highlighter from '../styles/highlighter.json' with { type: 'json' }
import { recolorTemplatePaint, tintSolidPaint } from './template-colors.mjs'
import hype from '../styles/hype.json' with { type: 'json' }
import impact from '../styles/impact.json' with { type: 'json' }
import karaoke from '../styles/karaoke.json' with { type: 'json' }
import keyword from '../styles/keyword.json' with { type: 'json' }
import magazine from '../styles/magazine.json' with { type: 'json' }
import newsroom from '../styles/newsroom.json' with { type: 'json' }
import numeral from '../styles/numeral.json' with { type: 'json' }
import outline from '../styles/outline.json' with { type: 'json' }
import poster from '../styles/poster.json' with { type: 'json' }
import punch from '../styles/punch.json' with { type: 'json' }
import quiet from '../styles/quiet.json' with { type: 'json' }
import rise from '../styles/rise.json' with { type: 'json' }
import serif from '../styles/serif.json' with { type: 'json' }
import shine from '../styles/shine.json' with { type: 'json' }
import singalong from '../styles/singalong.json' with { type: 'json' }
import split from '../styles/split.json' with { type: 'json' }
import stack from '../styles/stack.json' with { type: 'json' }
import sticker from '../styles/sticker.json' with { type: 'json' }
import terminal from '../styles/terminal.json' with { type: 'json' }
import ticket from '../styles/ticket.json' with { type: 'json' }
import title from '../styles/title.json' with { type: 'json' }
import whisper from '../styles/whisper.json' with { type: 'json' }
import { fontChoice, projectFont, uploadedFontChoice } from './fonts.mjs'
import { referencePresets, arrangeReferenceRows } from './reference-styles.mjs'
import { referenceTypography } from './reference-design.mjs'
import { regionalPresets } from './regional.mjs'
import { hookPresets } from './hook-styles.mjs'
import { realEstatePresets } from './real-estate-styles.mjs'
import { shinePresets } from './shine-styles.mjs'
import { behindPersonPresets } from './behind-person-styles.mjs'
export { typefaces } from './fonts.mjs'
export const defaultStyle = { color: '#ffffff', highlight: '#f6ca62', backdrop: '#13121b', box: false, size: 6.6, font: 'Inter', bold: true, outline: true, uppercase: false }
export const styleFields = Object.keys(defaultStyle)
const original = { accent, billboard, block, bottom, cards, chalkline, chip, cinema, cover, downbeat, duo, editorial, flip, glass, glide, haiku, highlighter, hype, impact, karaoke, keyword, magazine, newsroom, numeral, outline, poster, punch, quiet, rise, serif, shine, singalong, split, stack, sticker, terminal, ticket, title, whisper }
const humanize = value => value.replace(/(^|[- ])\w/g, letter => letter.toUpperCase())
const deepMerge = (base, extra) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(extra)])].map(key => {
  const a = base[key]
  const b = extra[key]
  return [key, b === undefined ? a : a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b) ? deepMerge(a, b) : b]
}))
const variants = Object.values(original).flatMap(({ variants, ...style }) => Object.entries(variants || {}).map(([key, patch]) =>
  [style.name + ':' + key, { ...deepMerge(style, patch), label: style.label + ' · ' + humanize(key) }]))
const extras = {
  aurora: deepMerge(quiet, { name: 'aurora', label: 'Aurora', description: 'Soft teal text with a lavender emphasis and a slow rise.', color: '#BCFFED', recipe: { emphasis: { color: '#DCC4FF', scale: 1.18 }, enter: { frames: 13 } } }),
  marquee: deepMerge(newsroom, { name: 'marquee', label: 'Marquee', description: 'Gold capitals that light up as each word is spoken.', case: 'upper', color: '#FFB251', recipe: { active: { color: '#FFF9E8', scale: 1.09 }, enter: { kind: 'pop', frames: 5 } } }),
  vellum: deepMerge(cards, { name: 'vellum', label: 'Vellum', description: 'Warm serif lettering on a cream card with brick-red emphasis.', color: '#342719', recipe: { emphasis: { color: '#A33432' }, plate: { color: '#FFF0DB' } } }),
  'electric-lime': deepMerge(punch, { name: 'electric-lime', label: 'Electric Lime', description: 'Lime lettering with a vivid purple highlight and a punchy reveal.', color: '#D7FE43', recipe: { emphasis: { color: '#E19BFF' }, active: { color: '#E19BFF' } } }),
}
const depthFont = {
  serif: { family: 'Instrument Serif Italic', file: 'InstrumentSerif-Italic.ttf', weight: 400 },
  bold: { family: 'Montserrat ExtraBold', file: 'Montserrat-ExtraBold.ttf', weight: 800 },
  tall: { family: 'Anton', file: 'Anton-Regular.ttf', weight: 400 },
}
const depthStyles = Object.fromEntries([
  ['silk-rise', 'Silk Rise', 'Peach italic type rises softly behind the subject.', '#FFC9BB', 'serif', 'rise', 29],
  ['neon-drift', 'Neon Drift', 'Lime capitals glide laterally with a soft neon glow.', '#D9FF66', 'bold', 'drift', 34],
  ['silver-arc', 'Silver Arc', 'Silver headlines unfurl in a gentle arc.', '#DCEAFF', 'bold', 'arc', 27],
  ['gold-wipe', 'Gold Wipe', 'Condensed gold letters reveal with a travelling wipe.', '#FFD577', 'tall', 'wipe', 38],
  ['echo-drop', 'Echo Drop', 'Lavender lettering drops into place with a fading echo.', '#D4B4FF', 'tall', 'echo', 36],
].map(([id, label, description, color, font, movement, y]) => [id, {
  ...quiet, name: id, label, description, case: 'sentence', size: 4.5,
  position: { x: 50, y: 79, marginX: 7 },
  anim: { type: 'studio-depth', movement },
  behind: { enabled: true, bigY: y, bigWidth: 93, bigMaxSize: 25, bigColor: color, bigFont: depthFont[font] },
}]))
const customTypography = { ...referencePresets, ...regionalPresets, ...hookPresets, ...realEstatePresets, ...shinePresets, ...behindPersonPresets }
const lyricStyles = new Set(['billboard', 'chalkline', 'downbeat', 'singalong'])
const definitions = Object.fromEntries([...Object.entries(original), ...variants, ...Object.entries(extras), ...Object.entries(depthStyles),
  ...Object.entries(customTypography).map(([id, preset]) => [id, { ...quiet, ...preset }])])
export const presetIds = Object.keys(definitions)
export const usesForeground = style => !style.hidden && (Object.hasOwn(depthStyles, style.preset) || Boolean(customTypography[style.preset]?.reference?.rows.some(row => row.behind)))
const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback
function uiStyle(preset, id) {
  const fill = preset.recipe?.plate?.color || preset.container?.fill
  const accent = preset.behind?.bigColor || preset.emphasis?.color || preset.recipe?.emphasis?.color || preset.activeColor?.fallback || preset.activeColor || preset.recipe?.active?.color
  return {
    ...defaultStyle, preset: id, overrides: [],
    color: hex(preset.color, defaultStyle.color), highlight: hex(accent, defaultStyle.highlight),
    backdrop: hex(fill, defaultStyle.backdrop), box: Boolean(fill), size: preset.size,
    font: /serif/i.test(preset.font.family) ? 'Instrument Serif' : /montserrat/i.test(preset.font.family) ? 'Montserrat' : 'Inter',
    bold: preset.font.weight >= 600, outline: Boolean(preset.recipe?.stroke || preset.shadow), uppercase: preset.case === 'upper',
  }
}
export const catalog = [
  { id: 'clean', label: 'Clean', description: 'Simple, easy-to-read captions with editable highlights.', style: defaultStyle },
  ...Object.entries(definitions).map(([id, preset]) => ({
    id, label: preset.label || humanize(id), description: preset.description,
    sample: preset.sample,
    demo: preset.demo,
    demoRows: preset.demo===undefined ? undefined : preset.reference?.rows,
    group: Object.hasOwn(shinePresets,id) ? 'Shine' : Object.hasOwn(realEstatePresets,id) ? 'Real Estate' : Object.hasOwn(hookPresets,id) ? 'Hook Collection' : Object.hasOwn(regionalPresets,id) ? 'Regional' : Object.hasOwn(referencePresets, id) ? 'Reference styles' : Object.hasOwn(depthStyles, id) || Object.hasOwn(behindPersonPresets,id) ? 'Behind objects' : Object.hasOwn(extras, id) ? 'Studio' : lyricStyles.has(preset.name) ? 'Lyrics' : 'Original',
    style: uiStyle(preset, id),
  })),
]
const templateById = new Map(catalog.map(preset=>[preset.id,preset.style]))
export function captionStyleFor(style,cue) {
  const template = templateById.get(cue?.template)
  let result = style
  if (template) {
    const preserved = Object.fromEntries(['hidden','transition','motion','uploadedFont','uploadedFonts']
      .filter(key=>style[key]!==undefined).map(key=>[key,style[key]]))
    result = {...template,...preserved}
  }
  if (!cue?.appearance) return result
  const { font, ...values } = cue.appearance
  const overrides = new Set(result.overrides)
  for (const key of Object.keys(cue.appearance)) if (styleFields.includes(key)) overrides.add(key)
  if (font === null) overrides.delete('font')
  return {...result,...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,value ?? undefined])),
    font:font ?? result.font,overrides:[...overrides]}
}
export const trackUsesForeground = (style,cues) => cues.some(cue=>{
  const effective = captionStyleFor(style,cue)
  return !effective.hidden && usesForeground(effective)
})
export const nativePosition = () => ({ x: 50, y: 50 })
export const cuePosition = cue => {
  const oldDefault = cue.x === 50 && [50, 73, 76].includes(cue.y)
  return (cue.positionOverride ?? !oldDefault) ? { x: cue.x, y: cue.y } : nativePosition()
}

export const usesAnimatedStyle = (style, cues) => Boolean(style.referenceDesign || style.preset || style.transition || style.motion || style.effect || style.lines || style.useUploadedFont ||
  style.wordSpacing || style.lineSpacing || style.lineTypography?.some(Boolean) || !['Inter', 'Montserrat', 'Instrument Serif'].includes(style.font) ||
  cues?.some(({transitions,template,appearance}) => template || appearance || !transitions || transitions.in !== 'none' || transitions.out !== 'none' || transitions.word || transitions.wordEffect))

export function captionSize(style, { width, height }) {
  const autoScale = width < height && (style.preset ? !style.overrides?.includes('size') : style.size === defaultStyle.size)
  const base = autoScale ? Math.max(style.size, style.preset ? 5.8 : 7.8) : style.size
  return base * (style.scale ?? 100) / 100
}
export function captionCase(text, style) {
  switch (style.caseMode || (style.uppercase ? 'upper' : 'original')) {
    case 'upper': return text.toUpperCase()
    case 'lower': return text.toLowerCase()
    case 'title': return text.toLowerCase().replace(/(?:^|\s)\p{L}/gu, char => char.toUpperCase())
    default: return text
  }
}
function rendererStyle(style, video) {
  const plain = { ...quiet, name: 'studio-clean', size: style.size, wideScale: 1, case: 'sentence', shadow: null,
    position: { x: 50, y: 76, marginX: 5 }, recipe: { unit: 'page', emphasis: { scale: 1 }, upcoming: { opacity: 1 } } }
  const reference = style.referenceDesign && referenceTypography(style.referenceDesign)
  const { variants: unused, ...base } = reference ? {...plain,font:reference.rows[reference.focus].font,
    anim:{type:'studio-reference'},letterSpacing:-.022,lineHeight:1.04,reference} : definitions[style.preset] || plain
  const overrides = new Set(style.preset || reference ? style.overrides : styleFields)
  const result = { ...base, position: { ...base.position, ...nativePosition() },
    studio: { transition: style.transition, motion: style.motion, effect: style.effect, scale: (style.scale ?? 100) / 100,
      boxWidth: (style.boxWidth ?? 100) / 100, boxHeight: (style.boxHeight ?? 100) / 100, boxBorder: style.boxBorder,
      wordSpacing:(style.wordSpacing??100)/100,lineSpacing:(style.lineSpacing??100)/100 } }
  const referenceBox = base.reference && (base.reference.frame || base.reference.hookFrame || base.reference.list ||
    base.reference.cards || base.reference.rows.some(row=>row.plate || row.plateGradient))
  const tintBox = overrides.has('backdrop') || style.background === 'solid'
  if (tintBox) result.studio.frameTint = style.backdrop
  result.size = captionSize({ ...style, scale: 100 }, video)
  if (overrides.has('uppercase')) result.case = style.uppercase ? 'upper' : 'sentence'
  if (style.caseMode) {
    result.case = 'sentence'
    if (result.recipe) result.recipe = { ...result.recipe, case: 'sentence' }
  }
  if (overrides.has('font') || overrides.has('bold')) {
    result.font = fontChoice(style.font, style.bold)
  }
  const customFont = style.useUploadedFont && projectFont(style,style.uploadedFontId)
  if (customFont) result.font = uploadedFontChoice(customFont)
  if (overrides.has('color')) {
    result.color = style.color
    if (result.anim?.gradTop && result.anim.gradBottom) {
      const {gradient:[gradTop,gradBottom]}=recolorTemplatePaint({gradient:[result.anim.gradTop,result.anim.gradBottom]},style.color)
      result.anim={...result.anim,gradTop,gradBottom}
    }
  }
  if (overrides.has('highlight')) {
    result.activeColor = style.highlight
    result.emphasis = { ...result.emphasis, color: style.highlight }
    if (result.emphasis.gradTop && result.emphasis.gradBottom) {
      const {gradient:[gradTop,gradBottom]}=recolorTemplatePaint({gradient:[result.emphasis.gradTop,result.emphasis.gradBottom]},style.highlight)
      Object.assign(result.emphasis,{gradTop,gradBottom})
    }
    if (result.recipe) result.recipe = { ...result.recipe, emphasis: { ...result.recipe.emphasis, color: style.highlight } }
    if (result.behind?.enabled) result.behind = { ...result.behind, bigColor: style.highlight }
  }
  if (overrides.has('outline')) {
    result.studio.outline = style.outline
    if (!style.outline) {
      result.shadow = null
      if (result.recipe) result.recipe = { ...result.recipe, stroke: null }
    }
  }
  if (overrides.has('box') || overrides.has('backdrop')) {
    const hideBox=overrides.has('box')&&!style.box
    if (result.recipe?.plate) result.recipe = { ...result.recipe, plate: hideBox ? null : { ...result.recipe.plate,
      ...(tintBox ? {color:tintSolidPaint(result.recipe.plate.color,style.backdrop)} : {}) } }
    else if (result.container && !hideBox && tintBox) result.container = { ...result.container, fill: tintSolidPaint(result.container.fill,style.backdrop) }
    else if (!referenceBox && !result.container && style.box && (!lyricStyles.has(base.name) || overrides.has('box'))) result.studio.backdrop = style.backdrop
    // Styles whose original containers are part of the animation (glass, ticket, chip) keep that geometry.
  }
  if (style.background === 'solid') {
    if (result.recipe?.plate) result.recipe = { ...result.recipe, plate: { ...result.recipe.plate, color:tintSolidPaint(result.recipe.plate.color,style.backdrop) } }
    else if (result.container) result.container = { ...result.container, fill: tintSolidPaint(result.container.fill,style.backdrop) }
    else if (!referenceBox) result.studio.backdrop = style.backdrop
  }
  if (style.background === 'none' && result.recipe?.plate) result.recipe = { ...result.recipe, plate: null }
  if (style.background === 'none') delete result.studio.backdrop
  if (style.lines) result.studio.lines = style.lines
  if (style.lineTypography) result.studio.lineTypography = style.lineTypography.map(row => {
    if (!row) return row
    const local = row.useUploadedFont && projectFont(style,row.uploadedFontId)
    return {...row,font:local ? uploadedFontChoice(local) : row.font ? fontChoice(row.font,style.bold) : undefined}
  })
  if (base.reference) {
    result.reference = { ...base.reference, rows: base.reference.rows.map((row, index) => ({
      ...row,
      ...((overrides.has('font') || customFont) ? { font: result.font } : {}),
      ...(style.caseMode ? { case: undefined } : overrides.has('uppercase') ? { case: style.uppercase ? 'upper' : undefined } : {}),
      ...(overrides.has('color') && (index !== base.reference.focus || !overrides.has('highlight')) ? recolorTemplatePaint(row, style.color) : {}),
      ...(overrides.has('highlight') && index === base.reference.focus ? recolorTemplatePaint(row, style.highlight) : {}),
      ...(tintBox && (row.plate || row.plateGradient) ? recolorTemplatePaint(row, style.backdrop, 'plateGradient') : {}),
      ...(row.glow && { ...(style.glowColor ? {glow:style.glowColor} : {}), glowOpacity:style.glowOpacity ?? row.glowOpacity,
        glowRange:style.glowRange ?? row.glowRange, glowDistance:style.glowDistance ?? row.glowDistance}),
    })) }
  }
  return result
}

export function timedWords(cue) {
  let line = 0
  const tokens = cue.words.flatMap(word => word.text === '\n' ? (line++, []) : [{ ...word, line }])
  const span = cue.end - cue.start
  const sourceTimed = tokens.every((word, index) => Number.isInteger(word.start) && Number.isInteger(word.end) &&
    word.start >= cue.start && word.start < cue.end && word.end > word.start && (!index || word.start >= tokens[index - 1].start))
  return tokens.map((word, index) => ({
    text: word.text, line: word.line, emphasis: word.marked, color: word.color, font:word.font?fontChoice(word.font):undefined,
    startMs: sourceTimed ? word.start : Math.round(cue.start + span * index / tokens.length),
    endMs: sourceTimed ? Math.min(cue.end, word.end) : Math.round(cue.start + span * (index + 1) / tokens.length),
  }))
}
export function captionWords(cue, style) {
  const words = timedWords(cue)
  if (style.caseMode) words.forEach(word => { word.text = captionCase(word.text, style) })
  if (!words.length) return words
  const reference = style.referenceDesign || customTypography[style.preset]?.reference
  if (reference && !style.lines && !words.some(word => word.line > 0)) return arrangeReferenceRows(words, reference)
  const configuredLines = (style.lineTypography?.[2] ? 3 : style.lineTypography?.[1] ? 2 : 0)
  const lineCount = style.lines || (!words.some(word => word.line > 0) ? configuredLines : 0)
  if (!lineCount) return words
  const rows = Math.min(lineCount, words.length)
  const weight = words.map(word => Array.from(word.text).length + 1)
  let remaining = weight.reduce((total, size) => total + size, 0)
  let consumed = 0
  let line = 0
  for (const [i, word] of words.entries()) {
    const rowTarget = remaining / (rows - line)
    const remainingWords = words.length - i
    if (line + 1 < rows && consumed && (remainingWords === rows - line - 1 || (consumed >= weight[i] && consumed + weight[i] / 2 > rowTarget))) {
      remaining -= consumed
      line++
      consumed = 0
    }
    word.line = line
    consumed += weight[i]
  }
  return words
}
export function compositionFor(cues, style, video, { foreground = true } = {}) {
  if (cues.some(cue=>cue.template || cue.appearance)) {
    const result = compositionFor([],style,video,{foreground})
    const groups = new Map()
    const sequence = [...cues].sort((a,b)=>a.start-b.start||a.end-b.end).map(cue=>{
      const key = JSON.stringify([cue.template,cue.appearance])
      if (!groups.has(key)) groups.set(key,{index:groups.size,cues:[],style:captionStyleFor(style,cue)})
      const group = groups.get(key)
      group.cues.push({...cue,template:undefined,appearance:undefined})
      return {startMs:cue.start,endMs:cue.end,section:group.index}
    })
    result.captions.sequence = sequence
    result.captions.sections = [...groups.values()].map(group=>{
      const section = compositionFor(group.cues,group.style,video,{foreground})
      return {style:section.style,captions:section.captions}
    })
    return result
  }
  const preset = rendererStyle(style, video)
  const separateHeadline = preset.anim?.type === 'studio-depth'
  const big = preset.behind?.enabled && (foreground || !separateHeadline) ? [] : undefined
  const pages = [...cues].sort((a, b) => a.start - b.start || a.end - b.end).flatMap(cue => {
    if (style.hidden) return []
    let words = captionWords(cue, style)
    if (!words.length) return []
    const position = cuePosition(cue)
    const timing = { startMs: cue.start, endMs: cue.end, transitions: cue.transitions ?? preset.reference?.motion,
      offset: { x: position.x - (preset.position.x ?? 50), y: position.y - preset.position.y } }
    if (big) {
      const candidates = words.map((word, index) => ({ ...word, index,
        token: word.text.replace(/^[^\p{L}\p{M}\p{N}$₹€£]+|[^\p{L}\p{M}\p{N}%]+$/gu, ''),
      })).filter(word => word.token)
      const marked = candidates.filter(word => word.emphasis)
      const ranked = marked.length ? marked : candidates.sort((a, b) => Array.from(b.token).length - Array.from(a.token).length)
      const chosen = ranked.slice(0, preset.behind.maxBigWords ?? 1).sort((a, b) => a.startMs - b.startMs)
      if (chosen.length) {
        big.push({ ...timing, text:chosen.map(word => word.token).join(' '), color:chosen[0].color, front:!usesForeground(style),
          wordStartMs:chosen[0].startMs, wordEndMs:chosen.at(-1).endMs })
        if (separateHeadline) {
          const headlineWords = new Set(chosen.map(word => word.index))
          words = words.filter((_, index) => !headlineWords.has(index))
        }
      }
    }
    return words.length ? [{ ...timing, words }] : []
  })
  return { style: preset, layer: 'all', captions: { version: 1, video, style: preset.name, pages, big, studio: true } }
}


