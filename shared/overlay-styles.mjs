export const textPngStyles = [
  ['Marigold Brush','brush','#e88806','#ffd75c'], ['Petrol Brush','brush','#102c38','#276479'],
  ['Cherry Paint','brush','#9d1833','#fb5065'], ['Lagoon Paint','brush','#076680','#40cadd'],
  ['Cobalt Sweep','brush','#163f93','#608dfa'], ['Sage Drybrush','brush','#3d6250','#a9c38c'],
  ['Antique Gold Foil','foil','#9b550e','#fff0a6'], ['Copper Foil','foil','#6d2320','#ffc1a4'],
  ['Ice Foil','foil','#24506b','#e2f8ff'], ['Renaissance Plaque','plaque','#420e18','#f8c06e'],
  ['Night Plaque','plaque','#141c38','#cfbce4'], ['Forest Plaque','plaque','#07362a','#88c38e'],
  ['Racing Red','strap','#990925','#fc5664'], ['Carbon Gold','strap','#171722','#e8b757'],
  ['Tropic Label','strap','#046b61','#91e2b9'], ['Studio Aqua','chip','#0f5b70','#90dbea'],
  ['Ruby Glass','chip','#430b1b','#e38f9c'], ['Violet Glass','chip','#3e2378','#bd9fec'],
  ['Gilt Paper Scrap','scrap','#895101','#e3ac38'], ['Ink Paper Scrap','scrap','#101b26','#365163'],
  ['Blush Quote','quote-tag','#d74573','#ffe2ee'], ['Cream Quote','quote-tag','#8b5620','#fae2b8'],
].map(([name,kind,a,b])=>({id:name.toLowerCase().replaceAll(' ','-'),name,kind,a,b}))

export const textBackgrounds = [
  ['Ink','solid','#171324','#171324'], ['Ivory','solid','#e9dcc4','#e9dcc4'], ['Cherry','solid','#be123c','#be123c'],
  ['Citrus','solid','#a54b06','#a54b06'], ['Forest','solid','#155440','#155440'], ['Slate','solid','#34425b','#34425b'],
  ['Sunset','gradient','#f34362','#9848c8'], ['Lagoon','gradient','#087ea4','#16468a'], ['Iris','gradient','#b45ae5','#4b34ab'],
  ['Molten Gold','gradient','#a34a19','#f4a744'], ['Blue Hour','gradient','#453c8a','#182d55'], ['Midnight','gradient','#3c3156','#100e19'],
  ['Frosted Lilac','glass','#67599d','#d4c7ff'], ['Ice Glass','glass','#28627e','#acdfff'], ['Rose Glass','glass','#944b74','#ffc3d9'],
  ['Neon Lime','outline','#172623','#c1f857'], ['Electric Blue','outline','#192631','#5fe5ff'], ['Pink Tube','outline','#271827','#ff75bb'],
  ['Red Tear','torn','#bc1524','#fff4dc'], ['Paper Tape','torn','#ebd8bc','#fff9ee'], ['Black Tear','torn','#201f24','#c2bbc5'],
  ['Cinema Strip','ribbon','#254469','#b9dfff'], ['Saffron Tag','ribbon','#925114','#ffd57f'], ['Studio Tag','ribbon','#6e38a1','#ebc9ff'],
  ['Halftone','dots','#303458','#9f98e9'], ['Confetti','dots','#235841','#96e3aa'], ['Newsprint','dots','#5a4933','#e7cd9a'],
  ['Pinstripe','stripes','#222938','#aab9d8'], ['Candy Stripe','stripes','#78283f','#f0a6c5'], ['Caution Tape','stripes','#755318','#ffd25a'],
].map(([name,kind,a,b])=>({id:name.toLowerCase().replaceAll(' ','-'),name,kind,a,b})).concat(textPngStyles)

const textBackgroundById = new Map(textBackgrounds.map(style=>[style.id,style]))
const studioKinds = new Set(textPngStyles.map(style=>style.kind))

function studioTextArtwork({kind,a,b},uid,x,y,w,h) {
  const gradient = `<defs><linearGradient id="${uid}" x2="100%" y2="85%">
    <stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${a}"/>
    </linearGradient></defs>`
  const fill = `url(#${uid})`
  const brush = 'M3 12L14 9 8 6 49 8 55 5 91 8 108 5 162 7 189 5 195 9 237 8 253 10 244 14 256 16 248 20 256 24 250 29 256 32 246 37 252 40 221 45 228 49 190 49 170 54 153 50 104 53 92 50 57 53 42 48 14 51 22 46 2 44 11 40 1 35 11 31 4 27 11 21 2 18Z'
  let shape
  switch (kind) {
    case 'brush':
    case 'foil':
      shape = `<path d="${brush}" fill="${fill}"/><path d="M4 51h31m185-45h25M1 29h10m94 28h22m121-30h7" stroke="${b}" stroke-width="1.1" opacity=".67"/>`
      if (kind==='foil') shape += `<path d="M18 17L223 12 239 42 34 47Z" fill="${b}" fill-opacity=".22" stroke="${b}" stroke-width="1"/>`
      break
    case 'plaque':
      shape = `<path d="M4 21Q14 19 16 10H110L128 4 146 10H240Q242 19 252 21V39Q242 41 240 50H146L128 56 110 50H16Q14 41 4 39Z" fill="${a}" stroke="${b}" stroke-width="2.5"/><path d="M11 24Q19 21 21 15H112L128 10 144 15H235Q237 21 245 24V36Q237 39 235 45H144L128 50 112 45H21Q19 39 11 36Z" fill="${fill}" fill-opacity=".30" stroke="${b}" stroke-opacity=".55"/>`
      break
    case 'strap':
      shape = `<path d="M26 9H254L232 50H2Z" fill="${a}" stroke="${b}" stroke-width="2"/><path d="M29 14H246L230 43H13Z" fill="${fill}" opacity=".6"/><path d="M33 4H154M88 55H230" stroke="${b}" stroke-width="2"/>`
      break
    case 'chip':
      shape = `<rect x="3" y="7" width="250" height="46" rx="22" fill="${a}" stroke="${b}" stroke-width="2"/><path d="M22 13H233Q246 14 247 30H9Q10 16 22 13Z" fill="${fill}" opacity=".62"/><path d="M22 47H235" stroke="${b}" stroke-opacity=".47"/>`
      break
    case 'scrap':
      shape = `<path d="M1 10L12 7 26 9 46 5 61 12 80 10 96 12 116 8 140 10 158 5 178 8 196 13 216 7 236 11 255 7 251 19 254 24 250 38 254 51 232 49 208 55 183 48 160 54 141 49 122 52 101 49 81 55 63 50 43 55 22 50 2 52 5 37 1 23Z" fill="${fill}"/><path d="M19 15H236M18 46H235" stroke="${b}" opacity=".45" stroke-dasharray="3 3"/>`
      break
    case 'quote-tag':
      shape = `<path d="M15 7H242Q251 7 251 18V40Q251 49 241 49H43L26 57 28 49H15Q5 49 5 39V18Q5 7 15 7Z" fill="${b}" stroke="${a}" stroke-width="1.4"/><text x="16" y="35" font-family="serif" font-size="31" fill="${a}">“</text><text x="231" y="55" font-family="serif" font-size="27" fill="${a}">”</text>`
      break
  }
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 256 60" preserveAspectRatio="none">${gradient}${shape}</svg>`
}

export const imageEffects = [
  ['blur','Soft Blur'], ['glow','Soft Glow'], ['shadow','Drop Shadow'], ['float','Smooth Float'],
  ['breathe','Gentle Pulse'], ['frost','Frosted'], ['mono','Monochrome'], ['warm','Warm Film'], ['cool','Cool Tone'],
  ['light-edge','White Rim'], ['neon-edge','Neon Rim'], ['duotone','Violet Duotone'], ['ink','Hard Contrast'],
  ['hologram','Hologram'], ['soft-focus','Focus Pull'], ['drift','Side Drift'], ['pop-depth','Depth Pulse'],
]

export function textBackgroundArtwork(id, uid, x,y,w,h) {
  const style = textBackgroundById.get(id)
  if (!style) return ''
  const {kind,a,b} = style
  if (studioKinds.has(kind)) return studioTextArtwork(style,uid,x,y,w,h)
  const rect = attrs=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(h*.24,4)}" ${attrs}/>`
  if (kind==='gradient' || kind==='glass') {
    return `<defs><linearGradient id="${uid}" x2="100%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}" stop-opacity="${kind==='glass'?.35:1}"/></linearGradient></defs>`+
      rect(`fill="url(#${uid})" ${kind==='glass'?`stroke="${b}" stroke-opacity=".8" stroke-width=".25"`:''}`)
  }
  if (kind==='outline') return rect(`fill="${a}" stroke="${b}" stroke-width=".42"`)
  if (kind==='torn') {
    const edge = (base, sign) => Array.from({length:17},(_,i)=>`${x+w*(sign<0?i:16-i)/16},${base+sign*h*((i*7%5)/65)}`).join(' ')
    return `<polygon points="${edge(y,-1)} ${edge(y+h,1)}" fill="${b}"/><polygon points="${edge(y+h*.055,-1)} ${edge(y+h*.945,1)}" fill="${a}"/>`
  }
  if (kind==='ribbon') return `<polygon points="${x},${y} ${x+w},${y} ${x+w-h*.22},${y+h/2} ${x+w},${y+h} ${x},${y+h} ${x+h*.22},${y+h/2}" fill="${a}" stroke="${b}" stroke-width=".24"/>`
  if (kind==='dots' || kind==='stripes') {
    const pattern=kind==='dots'?`<circle cx="2" cy="2" r=".55" fill="${b}" opacity=".45"/>`:`<path d="M1 0V4" stroke="${b}" opacity=".4"/>`
    return `<defs><pattern id="${uid}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">${pattern}</pattern></defs>`+
      rect(`fill="${a}"`)+rect(`fill="url(#${uid})"`)
  }
  return rect(`fill="${a}"`)
}

export function imageTreatment(id, elapsed) {
  const phase = elapsed/1000 * Math.PI
  switch (id) {
    case 'blur': return {filter:'blur(0.75px)'}
    case 'glow': return {filter:'drop-shadow(0 0 1.4px #f7e9ff)'}
    case 'shadow': return {filter:'drop-shadow(0 1px 1px #000b)'}
    case 'float': return {transform:`translate(0 ${Math.sin(phase)*1.4})`}
    case 'breathe': return {transform:`scale(${1+.04*(1-Math.cos(phase))})`}
    case 'frost': return {filter:'blur(0.35px) contrast(0.88) brightness(1.17)'}
    case 'mono': return {filter:'grayscale(1)'}
    case 'warm': return {filter:'sepia(0.36) saturate(1.25)'}
    case 'cool': return {filter:'sepia(0.3) hue-rotate(157deg) saturate(1.2)'}
    case 'light-edge': return {filter:'drop-shadow(0 0 .45px #fff) drop-shadow(0 0 .65px #fff)'}
    case 'neon-edge': return {filter:'drop-shadow(0 0 1.2px #31f5e1) drop-shadow(0 0 2.1px #b658ff)'}
    case 'duotone': return {filter:'grayscale(1) sepia(.8) hue-rotate(235deg) saturate(2)'}
    case 'ink': return {filter:'grayscale(.85) contrast(1.8)'}
    case 'hologram': return {filter:`hue-rotate(${Math.sin(phase)*44}deg) saturate(1.5) drop-shadow(.9px 0 .6px #64e1ff)`}
    case 'soft-focus': return {filter:`blur(${(.35+.35*Math.cos(phase)).toFixed(3)}px)`}
    case 'drift': return {transform:`translate(${Math.sin(phase*.7)*2.1} 0)`}
    case 'pop-depth': return {transform:`scale(${1+.06*(1-Math.cos(phase))})`,filter:'drop-shadow(0 1.4px .8px #120a4775)'}
    default: return {}
  }
}
