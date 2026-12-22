import { fontChoice } from './fonts.mjs'

const font = (family, file, weight) => ({ family, file, weight })
const bold = font('Poppins ExtraBold', 'Poppins-ExtraBold.ttf', 800)
const italic = font('Poppins SemiBold Italic', 'Poppins-SemiBoldItalic.ttf', 600)
const serif = font('Instrument Serif Italic', 'InstrumentSerif-Italic.ttf', 400)
const display = font('Abril Fatface', 'AbrilFatface-Regular.ttf', 400)
const script = fontChoice('Great Vibes')
const condensed = fontChoice('Anton')
const gold = ['#fff3ac', '#ffd039', '#e78a19']
const lime = ['#eaff81', '#adff0b', '#49b000']
const row = (font, scale = 1, paint = {}) => ({ font, scale, ...paint })
const bloom = (glow, glowRange, glowOpacity) => ({glow, glowRange, glowOpacity, glowDistance:0})
const configs = [
  ['podcast-lime-glow','Podcast Lime Glow','White lead-in and electric lime emphasis.',1,[row(italic,.82,{case:'upper',...bloom('#cfffd1',18,48)}),row(bold,1.42,{case:'upper',color:'#b4ff35',...bloom('#65ff19',38,85)})]],
  ['cinema-cyan-glow','Cinema Cyan Glow','Crisp white text with a cyan highlight and soft bloom.',1,[row(bold,.91,{case:'upper',...bloom('#ddf6ff',26,70)}),row(bold,1.32,{case:'upper',color:'#79fff6',...bloom('#20e7f8',42,90)})]],
  ['movie-gold-glow','Movie Gold Glow','Condensed ivory text with a glowing gold signature.',1,[row(condensed,.90,{case:'upper',...bloom('#fff3d6',18,58)}),row(script,1.52,{color:'#fff163',...bloom('#ffcf19',43,88)})]],
  ['golden-punch', 'Golden Punch', 'Gold gradient headline with italic white lines.', 1, [row(italic, .91, {y:-.28}), row(bold, 2.06, {gradient:gold, y:.05}), row(italic, .94, {y:.31})]],
  ['red-ribbon', 'Red Ribbon', 'White italic serif on a solid red ribbon.', 1, [row(bold, .9, {y:-.2}), row(serif, 1.77, {plate:'#d5170a', y:.22})], {split:'last'}],
  ['lime-editorial', 'Lime Editorial', 'Lime display serif framed by white supporting lines.', 1, [row(bold,.92,{y:-.26}), row(display,1.63,{gradient:lime, y:.04}), row(bold,.88,{y:.27})]],
  ['lime-signature', 'Lime Signature', 'Glowing lime serif with an overlapping white signature.', 0, [row(display,1.92,{gradient:lime, glow:'#84f91d', y:-.02}), row(script,1.42,{y:-.39})]],
  ['cyan-stack', 'Cyan Stack', 'Three compact bold lines with a cyan center.', 1, [row(bold,1.12), row(bold,1.23,{color:'#03b8f1'}), row(bold,1.12)]],
  ['lime-frame', 'Lime Frame', 'Pale lime italic text in a dark framed box.', 1, [row(italic,.71,{color:'#f3f4e9'}), row(serif,1.93,{gradient:['#fbffd3','#c8f375','#9bd84a'], glow:'#a0e43d'})], {frame:true,split:'last'}],
  ['red-pop', 'Red Pop', 'Heavy white type on a bright rounded red block.', 1, [row(fontChoice('Outfit'),.7,{y:-.18}), row(bold,1.68,{plate:'#ff170b',radius:.18}), row(fontChoice('Outfit'),.72,{y:.16})]],
  ['color-cascade', 'Color Cascade', 'Yellow and cyan accents step across the caption.', 1, [row(bold,.99), row(bold,1.31,{color:'#ffe955', x:-.08}), row(bold,1.19,{color:'#00bff0', x:.16,y:-.32}), row(bold,.97,{x:-.09,y:-.24})]],
  ['neon-marker', 'Neon Marker', 'Neon lime marker lettering over uppercase white text.', 0, [row(fontChoice('Permanent Marker'),1.18,{color:'#b8ff26',glow:'#8bff00',case:'upper'}), row(bold,.93,{case:'upper'})]],
  ['amber-banner', 'Amber Banner', 'Condensed amber gradient with a compact white lead-in.', 1, [row(bold,.79,{case:'upper'}), row(condensed,1.6,{gradient:['#ffedb1','#ffc55d','#df7b16'],case:'upper',y:.12})]],
]
export const referencePresets = Object.fromEntries(configs.map(([name,label,description,focus,rows,options]) => [name, {
  name, label, description, size: rows.some(row=>row.glowOpacity!==undefined)?5.5:7, color: '#ffffff', font: bold, case: 'sentence',
  wideScale: 1.15, lineHeight: 1.04, letterSpacing: -.02,
  position: {x:50,y:name === 'lime-frame' ? 84 : 71,marginX:5},
  page: {maxLines:4}, anim: {type:'studio-reference'},
  emphasis: {color: rows[focus].gradient?.[1] || rows[focus].color || '#ffffff'},
  reference: {focus, rows, ...options},
}]))

export function arrangeReferenceRows(words, {rows, focus, split}) {
  if (rows.length === 1) return words
  if (words.length === 1) return [{...words[0], line:focus}]
  if (split === 'balanced') return words.map((word,i) => ({...word,line:Math.min(rows.length-1,Math.floor(i*rows.length/words.length))}))
  if (rows.length === 2) {
    const middle = split === 'last' ? words.length - 1 : split === 'first' ? 1 : Math.ceil(words.length / 2)
    return words.map((word,i) => ({...word,line:i < middle ? 0 : 1}))
  }
  if (split === 'first') return words.map((word, i) => ({...word, line: i === 0 ? 0 : 1 + Math.floor((i - 1) * (rows.length - 1) / (words.length - 1))}))
  if (split === 'last') return words.map((word, i) => ({...word, line: i === words.length - 1 ? rows.length - 1 : Math.floor(i * (rows.length - 1) / (words.length - 1))}))
  if (words.length === 2) return words.map((word,i) => ({...word,line:i === 1 ? focus : 0}))
  const middle = Math.floor(words.length / 2)
  const explicit = words.findIndex((word,i) => i > 0 && i < words.length - 1 && word.emphasis)
  const selected = explicit >= 0 ? explicit : middle
  return words.map((word,i) => ({...word,line:i < selected ? 0 : i === selected ? 1 : rows.length === 4 && i === selected + 1 ? 2 : rows.length - 1}))
}
