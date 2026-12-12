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
  ['prism-cut','Prism Cut','PRISM\ncut',0,[
    row(black,2.18,{gradient:['#a59bff','#e6ffff','#71ddff','#ed8cff'],gradientAcross:true,sheen:true,fringe:['#af68ff','#80fbff'],shear:-11,case:'upper'}),
    row(italic,1.24,{color:'#ebf5ff',x:.36,y:-.17}),
  ],'unfold','wipe'],
  ['amber-noir','Amber Noir','the\nAFTER HOURS',1,[
    row(serif,1.42,{color:'#ffe8af',glow:'#ffbd694d',x:-.42,y:.07}),
    row(heavy,1.92,{gradient:gold,sheen:true,plateGradient:['#240e09','#51280e','#26090a'],plateSheen:true,radius:.05,case:'upper'}),
  ],'soft-focus','fade'],
  ['electric-orbit','Electric Orbit','electric\nORBIT',1,[
    row(italic,1.24,{color:'#bef5ff',x:-.4}),
    row(black,2.04,{gradient:cyan,glow:'#00d6f8aa',ornament:'orbit',stroke:'#1d8eff',strokeWidth:.037,sheen:true,case:'upper'}),
  ],'zoom','soft-focus'],
  ['ruby-satin','Ruby Satin','Ruby\nSATIN',0,[
    row(script,2.04,{gradient:['#fff0eb','#ff9dba','#b9005b','#f77fa1'],sheen:true,glow:'#f5377e81',x:-.32}),
    row(sans,1.08,{color:'#fff0f7',strike:'#ff89a3',x:.3,case:'upper',y:-.16}),
  ],'silk-rise','silk-rise'],
  ['polar-signal','Polar Signal','POLAR\nSIGNAL',1,[
    row(black,1.35,{color:'#b9f2ff',x:-.4,case:'upper'}),
    row(heavy,2.07,{gradient:['#e9fbff','#73bdff','#114cca','#b9e7ff'],sheen:true,depth:'#09244e',glow:'#408bff9c',stroke:'#c9f5ff',strokeWidth:.055,case:'upper'}),
  ],'drift','to-right'],
  ['jade-engraving','Jade Engraving','jade\nengraving',1,[
    row(serif,1.45,{color:'#c8ffe2',angle:-5}),
    row(serif,2.02,{gradient:['#efffe6','#8dd9b9','#297d69','#d7ffe9'],distressed:true,sheen:true,depth:'#03473e',glow:'#1bcf9d55'}),
  ],'wipe','fade'],
  ['sunset-ticket','Sunset Ticket','SUNSET\nticket',0,[
    row(black,1.88,{gradient:['#fff6c5','#ffc954','#fc6f48'],plateGradient:['#5c2359','#902366','#3c1846'],plateSheen:true,angle:-4,radius:.18,case:'upper'}),
    row(script,1.57,{color:'#fff1d8',glow:'#ff884b70',x:.28,y:-.07}),
  ],'from-left','to-right'],
  ['violet-comet','Violet Comet','VIOLET\ncomet',0,[
    row(heavy,2.15,{gradient:purple,gradientAcross:true,sheen:true,glow:'#a740ec92',depth:'#360671',shear:-14,ornament:'sparkle',case:'upper'}),
    row(italic,1.30,{color:'#f4dbff',x:.30,y:-.10}),
  ],'push','push'],
  ['ivory-spotlight','Ivory Spotlight','Ivory\nSPOTLIGHT',1,[
    row(script,1.85,{color:'#fff6e0',x:-.34,y:.13,glow:'#ffde8a69'}),
    row(black,1.54,{gradient:['#fcf5d9','#f5faff','#7c8fac','#f5ede0'],sheen:true,plate:'#11172edb',plateSheen:true,radius:.30,case:'upper'}),
  ],'soft-focus','soft-focus'],
  ['acid-horizon','Acid Horizon','ACID\nhorizon',0,[
    row(black,2.18,{gradient:['#eeff97','#80f702','#c9fa17','#ffffd4'],gradientAcross:true,sheen:true,depth:'#225318',glow:'#8ef22b80',case:'upper'}),
    row(serif,1.50,{color:'#ecffcc',plate:'#172414b0',radius:.15,x:.38}),
  ],'unfold','shrink'],
]

export const shinePresets = Object.fromEntries(designs.map(([slug, label, sample, focus, rows, enter, exit]) => {
  const name = 'shine-' + slug
  return [name, {
    name, label, sample, description: label + ' caption treatment.',
    size: 8.2, color: '#ffffff', font: black, case: 'sentence', wideScale: 1.05,
    lineHeight: 1, letterSpacing: -.031, position: { x: 50, y: 71, marginX: 8 },
    page: { maxLines: 4 }, anim: { type: 'studio-reference' },
    emphasis: { color: rows[focus].gradient?.[1] || rows[focus].color || '#ffffff' },
    reference: { focus, rows, hook: true, measureRows: true, motion:enter?{in:enter,out:exit,word:false}:undefined },
  }]
}))
