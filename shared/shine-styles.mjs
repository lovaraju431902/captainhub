import { fontChoice } from './fonts.mjs'

const black = { family: 'Montserrat Black', file: 'Montserrat-Black.ttf', weight: 900 }
const heavy = { family: 'Poppins Black', file: 'Poppins-Black.ttf', weight: 900 }
const italic = { family: 'Poppins SemiBold Italic', file: 'Poppins-SemiBoldItalic.ttf', weight: 600 }
const sans = fontChoice('Inter', true)
const serif = { family: 'Instrument Serif Italic', file: 'InstrumentSerif-Italic.ttf', weight: 400 }
const script = fontChoice('Great Vibes')
const rounded = fontChoice('Fredoka One')
const row = (font, scale, paint = {}) => ({ font, scale, ...paint })
const gold = ['#ab590c', '#f7b63b', '#fff9cf', '#fff', '#ffdd63', '#9b4b0c']
const chrome = ['#fff', '#deeaff', '#8598bf', '#fafcff', '#93aaca', '#d4e3ff']
const cyan = ['#008aae', '#0df6fb', '#c0ffff', '#28def5', '#00aadd']
const blue = ['#00e3ff', '#04f9f7', '#0077de', '#00eafe', '#0053c9']
const purple = ['#fff4ff', '#b31ae6', '#7f00ba', '#f5b5ff', '#ac0de4', '#640aa6']

const designs = [
  ['premium-red', 'Premium Red', 'premium red', 0, [
    row(italic, 1.75, { plate: '#e90026', plateSheen: true, echo: '#32000a' }),
  ]],
  ['scarlet-strike', 'Scarlet Strike', 'wrong statement', 0, [
    row(sans, 1.56, { color: '#fff5f3', strike: '#ff063c', glow: '#ff6b6370' }),
  ]],
  ['3d-animation', '3D Animation', '3D\nANIMATION', 1, [
    row(black, 1.93, { gradient: blue, gradientAcross: true, depth: '#052b60', case: 'upper' }),
    row(black, 1.96, { gradient: blue, gradientAcross: true, depth: '#06306a', case: 'upper', shear: -13, stretch: 1.18, y: -.17 }),
  ]],
  ['drop-shadow', 'Drop Shadow', 'DROP\nSHADOW', 1, [
    row(black, 1.94, { gradient: purple, gradientAcross: true, depth: '#470064', stroke: '#ffedff', strokeWidth: .058, glow: '#d87cf095', x: -.44, stretch: 1.16, case: 'upper' }),
    row(black, 2.05, { gradient: purple, gradientAcross: true, depth: '#470064', stroke: '#ffedff', strokeWidth: .058, glow: '#d87cf095', stretch: 1.16, case: 'upper', y: -.12 }),
  ]],
  ['cinematic-gold', 'Cinematic Gold', 'cinematic\ncaption', 0, [
    row(sans, 2.12, { gradient: gold, gradientAcross: true, sheen: true, depth: '#71410d' }),
    row(serif, 1.76, { y: -.20 }),
  ]],
  ['editing-aqua', 'Editing Aqua', 'editing\ncapcut', 1, [
    row(serif, 1.78, { glow: '#b8faff44', y: .07 }),
    row(heavy, 2.28, { gradient: cyan, gradientAcross: true, sheen: true, depth: '#005465', y: -.17 }),
  ]],
  ['blurry-effects', 'Blurry Effects', 'try this\nBlurry\neffects', 1, [
    row(sans, 1.06, { glow: '#ffffff54', y: .13 }),
    row(heavy, 2.44, { gradient: ['#ffab07', '#ff8603', '#ff4a02'], fringe: ['#e90d6d', '#64f94f'], depth: '#af1700', y: -.13 }),
    row(sans, 1.05, { glow: '#ffffff54', x: .30, y: -.27 }),
  ]],
  ['red-metal', 'Red Metal', 'PREMIUM', 0, [
    row(black, 2.02, { gradient: ['#fff5d9', '#ff3213', '#b70009', '#ff2416', '#ff5a0c'], stroke: '#fff1e9', strokeWidth: .075, glow: '#ff281b73', depth: '#870000', sheen: true, stretch: 1.16, case: 'upper' }),
  ]],
  ['important-files', 'Important Files', 'important\nfiles', 0, [
    row(serif, 1.62, { color: '#ff3082', ornament: 'orbit', x: -.23 }),
    row(serif, 1.58, { x: .39, y: -.13 }),
  ]],
  ['christmas-vibes', 'Christmas Vibes', 'CHRISTMAS VIBES\nStarts', 0, [
    row(rounded, 1.16, { gradient: ['#ff4521', '#ff4a10', '#ff4810', '#fff010', '#ffeb00'], gradientAcross: true, depth: '#9c210b', ornament: 'sparkle', case: 'upper' }),
    row(script, 1.59, { x: -.16, y: -.34 }),
  ]],
  ['liquid-chrome', 'Liquid Chrome', 'LIQUID\nCHROME', 1, [
    row(serif, 1.23, { color: '#def4ff', x: -.29 }),
    row(black, 2.00, { gradient: chrome, stroke: '#f5faff', strokeWidth: .052, depth: '#34496b', sheen: true, case: 'upper' }),
  ]],
  ['rose-foil', 'Rose Foil', 'Rose\nFOIL', 1, [
    row(script, 1.81, { color: '#ffe2ec', x: -.34, y: .20 }),
    row(black, 2.16, { gradient: ['#581b41', '#e2739d', '#fff0d9', '#f9b5c5', '#8b214c', '#f7b3b4'], gradientAcross: true, depth: '#571431', sheen: true, case: 'upper', y: -.10 }),
  ]],
  ['emerald-flash', 'Emerald Flash', 'EMERALD\nFLASH', 0, [
    row(black, 1.86, { gradient: ['#003b30', '#00d989', '#cbffcc', '#28ec89', '#007d59'], gradientAcross: true, case: 'upper', glow: '#2cff9d66', sheen: true, depth: '#003e39' }),
    row(sans, 1.16, { color: '#e6fff4', x: .29, case: 'upper', y: -.13 }),
  ]],
  ['solar-flare', 'Solar Flare', 'SOLAR\nFLARE', 0, [
    row(black, 2.03, { gradient: ['#ff5c00', '#ffd125', '#fff9c5', '#ffac08', '#ff4508'], gradientAcross: true, depth: '#ab290a', glow: '#ffaa3275', sheen: true, case: 'upper', shear: -9 }),
    row(serif, 1.49, { color: '#ffefce', case: 'upper', x: .30, y: -.11 }),
  ]],
]

export const shinePresets = Object.fromEntries(designs.map(([slug, label, sample, focus, rows]) => {
  const name = 'shine-' + slug
  return [name, {
    name, label, sample, description: label + ' caption treatment.',
    size: 8.2, color: '#ffffff', font: black, case: 'sentence', wideScale: 1.05,
    lineHeight: 1, letterSpacing: -.031, position: { x: 50, y: 71, marginX: 8 },
    page: { maxLines: 4 }, anim: { type: 'studio-reference' },
    emphasis: { color: rows[focus].gradient?.[1] || rows[focus].color || '#ffffff' },
    reference: { focus, rows, hook: true, measureRows: true },
  }]
}))
