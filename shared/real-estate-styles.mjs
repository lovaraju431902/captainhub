import { fontChoice } from './fonts.mjs'

const sans = fontChoice('Inter')
const bold = fontChoice('Inter', true)
const heavy = fontChoice('Archivo Black')
const condensed = fontChoice('Anton')
const italic = { family: 'Poppins SemiBold Italic', file: 'Poppins-SemiBoldItalic.ttf', weight: 600 }
const serif = { family: 'Instrument Serif Italic', file: 'InstrumentSerif-Italic.ttf', weight: 400 }
const row = (font, scale, paint = {}) => ({ font, scale, ...paint })
const white = '#fffdf5'
const gold = ['#fff9b5', '#fff27b', '#ffca08', '#e18d00']
const silver = ['#ffffff', '#ffffff', '#d9d6cf', '#9da6ad']
const pink = ['#ffd7ff', '#fff0fa', '#df65c6', '#96216b']
const green = ['#c1de72', '#789d36', '#354a20']
const navy = ['#7465aa', '#312969', '#120d3f']
const orange = ['#ffea8e', '#ffb80d', '#ee7800', '#b74404']

// Keep the reference copy in the gallery. The editor styles the current cue's actual words.
const designs = [
  ['agent-story', 'Agent Story', 'Imagine the\nprice\nasking\n$850,000', 1, 45, [
    row(bold, .65, { x: -.18 }),
    row(heavy, 1.87, { gradient: green, behind: true, y: -.18 }),
    row(bold, .62, { separation: 1.15 }),
    row(serif, 1.40, { gradient: gold, sheen: true, stroke: '#38260f', strokeWidth: .035, y: -.22 }),
  ]],
  ['number-story', 'Number Story', 'Imagine making\n1,000,000', 1, 25, [
    row(italic, .68, { color: white, y: .19 }),
    row(heavy, 1.52, { gradient: pink, sheen: true, glow: '#bf477b', y: -.11 }),
  ]],
  ['gradient-estate', 'Gradient Estate', '$420,000\nlisted at\nImagine a home', 0, 44, [
    row(condensed, 2.05, { stroke: '#bacc83', strokeWidth: .04, gradient: ['#a5c75921', '#efa04e2e', '#daf39660'], behind: true, x: .26 }),
    row(bold, .58, { x: -.68, y: -.17 }),
    row(italic, .79, { separation: 1.45 }),
  ], 'first'],
  ['dimension-story', 'Dimension Story', 'Some homes get\nseen\nNow look closer', 1, 39, [
    row(bold, .66, { color: white }),
    row(heavy, 1.83, { gradient: navy, y: -.2, echo: '#100d32', stroke: '#9e90ca', strokeWidth: .021 }),
    row(italic, .64, { separation: 1.35, x: -.36 }),
  ]],
  ['estate-stack', 'Estate Stack', 'Buy your dream\nlake\nHOME', 2, 27, [
    row(heavy, .83, { gradient: ['#fffafa', '#ffe9fb', '#ff33b1', '#ed1496'], gradientAcross: true, x: -.25 }),
    row(bold, .91, { x: -.55, y: -.24 }),
    row(heavy, 1.91, { gradient: ['#bf7d41', '#974921', '#5a2916'], behind: true, y: -.30, echo: '#391d13' }),
  ], 'last'],
  ['estate-glide', 'Estate Glide', 'One of the\nBIGGEST', 1, 24, [
    row(italic, .61, { y: .18, reveal: true }),
    row(italic, 1.76, { gradient: silver, sheen: true, reveal: true, stroke: '#27312c', strokeWidth: .045, echo: '#172021', case: 'upper' }),
  ]],
  ['estate-hook', 'Estate Hook', 'But is\nthis\nTHE ONE?', 2, 23, [
    row(sans, .70, { x: -.22 }), row(bold, .88, { y: -.1 }),
    row(heavy, 1.53, { gradient: silver, case: 'upper', y: -.23, sheen: true }),
  ]],
  ['rise-up', 'Rise Up', 'Most people\nQUIT\nway TOO\nearly', 1, 40, [
    row(italic, .72, { x: -.22 }),
    row(heavy, 1.92, { gradient: gold, case: 'upper', glow: '#ffcd0070', sheen: true, y: -.12 }),
    row(bold, .8, { gradient: ['#ffffff', '#dcfbff', '#05a5fa'], separation: .84 }),
    row(italic, .65, { y: -.11, x: .19 }),
  ]],
  ['soft-stack', 'Soft Stack', 'Discipline', 0, 65, [
    row(serif, 1.63, { gradient: ['#ffffff', '#fff7df', '#d9d5c9'], sheen: true }),
  ]],
  ['studio-switch', 'Studio Switch', 'CONSISTENCY', 0, 69, [
    row(serif, 1.5, { gradient: ['#fffae8', '#dfe0d7', '#ffffff', '#aaa396'], case: 'upper', sheen: true }),
  ]],
  ['big-figure', 'Big Figure', '1\nYou can reach\nMillion', 0, 34, [
    row(condensed, 2.55, { gradient: gold, sheen: true, x: -.67, y: 1.22, angle: 8 }),
    row(italic, .65, { x: .40, y: -.19 }), row(italic, 1.22, { gradient: gold, x: .42, y: -.23 }),
  ], 'first'],
  ['colour-stack', 'Colour Stack', 'How to\nEdit your\nVIDEOS', 2, 38, [
    row(italic, .58, { x: -.38 }),
    row(bold, 1.03, { gradient: ['#e7fbff', '#00c3ff', '#2384ba', '#f4fbff'], gradientAcross: true, x: .30, y: -.15 }),
    row(italic, 1.49, { gradient: orange, sheen: true, x: -.24, y: .12, case: 'upper' }),
  ]],
  ['poster-italic', 'Poster Italic', 'How to\nGrow\nfaster?', 1, 70, [
    row(italic, .62, { x: .39, y: .26 }),
    row(italic, 1.83, { gradient: silver, sheen: true, x: -.20 }),
    row(italic, .76, { x: .15, y: -.24 }),
  ]],
  ['amber-pass','Amber Pass','Home\nstarts here',0,40,[
    row(heavy,2.04,{gradient:['#fff3b5','#ffcc66','#b66320'],sheen:true,depth:'#754015',behind:true,anchorY:32}),
    row(bold,.66,{anchorY:66}),
  ],'first'],
  ['glass-headline','Glass Headline','This is where your next chapter\nBegins',1,39,[
    row(bold,.7,{anchorY:63}),
    row(heavy,1.85,{gradient:['#c3ff88','#26e247','#017f28'],behind:true,anchorY:33,sheen:true}),
  ],'last'],
  ['luma-word','Luma Word','Imagine\ncalling it home',0,40,[
    row(heavy,1.75,{gradient:['#ffffff','#b8daff','#3686eb'],gradientAcross:true,behind:true,anchorY:34,sheen:true}),
    row(italic,.72,{anchorY:67}),
  ],'first'],
]

const estateBehind={ 'agent-story':1,'number-story':1,'gradient-estate':0,'dimension-story':1,'estate-stack':2,
  'estate-glide':1,'estate-hook':2,'rise-up':1,'big-figure':0,'colour-stack':2 }
const rowAnchors={
  'agent-story':[19,32,47,60], 'number-story':[20,32], 'gradient-estate':[32,16,59], 'dimension-story':[19,33,59],
  'estate-stack':[15,23,34], 'estate-glide':[19,32], 'estate-hook':[17,23,33], 'rise-up':[18,32,58,68],
  'soft-stack':[68], 'studio-switch':[70], 'big-figure':[33,26,48], 'colour-stack':[18,24,34], 'poster-italic':[56,67,74],
}
export const realEstatePresets = Object.fromEntries(designs.map(([slug, label, sample, focus, y, rows, split],index) => {
  const name = 'estate-' + slug
  const positioned=rows.map((definition,i)=>({...definition,
    ...(rowAnchors[slug] && {anchorY:rowAnchors[slug][i]}),
    ...(estateBehind[slug]===i && {behind:true})}))
  return [name, {
    name, label, sample, demo:index%3, description: label + ' layered property caption style.',
    size: 6.6, color: white, font: bold, case: 'sentence', wideScale: 1.15,
    lineHeight: 1.02, letterSpacing: -.012, position: { x: 50, y, marginX: 9 },
    page: { maxLines: 4 }, anim: { type: 'studio-reference' },
    emphasis: { color: rows[focus].gradient?.[1]?.slice(0, 7) || rows[focus].color || white },
    shadow: { x: 0, y: .065, blur: .16, color: '#101017b0' },
    reference: { focus, rows:positioned, hook: true, split, measureRows: true },
  }]
}))
