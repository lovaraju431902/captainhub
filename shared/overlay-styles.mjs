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
].map(([name,kind,a,b])=>({id:name.toLowerCase().replaceAll(' ','-'),name,kind,a,b}))

export const imageEffects = [
  ['blur','Soft Blur'], ['glow','Soft Glow'], ['shadow','Drop Shadow'], ['float','Smooth Float'],
  ['breathe','Gentle Pulse'], ['frost','Frosted'], ['mono','Monochrome'], ['warm','Warm Film'], ['cool','Cool Tone'],
]

export function textBackgroundArtwork(id, uid, x,y,w,h) {
  const style = textBackgrounds.find(item=>item.id===id)
  if (!style) return ''
  const {kind,a,b} = style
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
    default: return {}
  }
}
