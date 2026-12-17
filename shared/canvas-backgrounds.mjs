import { featherGradients, shapeArtwork } from './layer-artwork.mjs'
import { cueMotion } from './caption-transitions.mjs'
import { fontChoice, projectFont, typefaces, uploadedFontChoice } from './fonts.mjs'
import { imageTreatment, textBackgroundArtwork } from './overlay-styles.mjs'
import { overlayPlacement, overlayTextAt } from './overlay-motion.mjs'
// Colors and pattern parameters are shared between the editor and the export renderer.
const animated = [
  ['Aurora','glow','#101d3e','#8758e8','#3bc7c2'],['Retro Grid','retro','#180d36','#fe46a6','#ffad71'],
  ['Poster Paper','dots','#e9e4d9','#a7a196'],['Sunburst','rays','#ffbd34','#f38c14','#fff2a0'],
  ['Bokeh Lights','bokeh','#101724','#f3afd5','#ffe567'],['Breathe','glow','#f8e3ef','#ecf0ff','#ffeff7'],
  ['Floating Shapes','shapes','#faf7ff','#c5ccf9','#ffd5ea'],['Gentle Waves','waves','#effaff','#b6ecfd','#74c9ee'],
  ['Ripple','rings','#ffffff','#d7dfff'],['Orbit','orbit','#100f15','#8e7ee9'],['Sliding Stripes','stripes','#fafaf9','#e3e3de'],
  ['Colour Shift','wash','#e5e9ff','#a8c6fd','#eacdf6'],['Moving Grid','grid','#f6f3ed','#ded9ce'],
  ['Scan Line','scan','#f3f7f9','#b0d0e5'],['Wandering Light','glow','#dfdddb','#ffffff','#eeeae6'],
  ['Turning Square','square','#f8f7f5','#a5a093'],['Twinkle Grid','dots','#141b32','#a9b9ff'],
  ['Rising Bubbles','bokeh','#b9e4ff','#f8ffff','#a6daf5'],['Flow Lines','lines','#10182b','#335680'],
  ['Starfield','stars','#0d1230','#ecedff'],['Morph Blob','shapes','#fff5fc','#d5b9ef','#ffaed1'],
  ['Turning Gradient','wash','#b4c6fc','#ffc5db','#ffe695'],['Snowfall','stars','#253444','#ffffff'],
  ['Turning Rings','rings','#f5f9fc','#8ea8b7'],['Dot Wave','dots','#111629','#7e98ff'],
  ['Swirl Rays','rays','#4e8fc6','#99cfff'],['Topo Lines','lines','#121f41','#5f77c0'],
  ['Cream Petals','shapes','#faf7ed','#282727','#d9cbb2'],['Grid Stars','stars','#f6f0d3','#7d7562'],
  ['Mesh Gradient','glow','#7976ea','#f7a8a1','#63b6f3'],['Film Grain','grain','#332d24','#c7baa6'],
  ['God Rays','rays','#161e2b','#b3a38a','#f1d290'],['Neon Waves','lines','#0c0d24','#3df0df','#c14aff'],
]
const textures = [
  ['Blue Plaster','grain','#e1edf5','#6b9cb8'],['Blush','grain','#f5ddd4','#d99990'],['Torn Paper','torn','#283653','#efeff4'],
  ['Newspaper','grain','#e4dfd0','#756f5f'],['Lavender','grain','#e8dbf8','#b59dc3'],['Linen','grid','#eae1c8','#d5c5a6'],
  ['Sage Wash','grain','#b9c9b5','#6c8d72'],['Recycled Paper','grain','#eae3d1','#9d927f'],
  ['Slate','grain','#384357','#121a28'],['Terracotta','grain','#bf7153','#813b24'],['Marble','lines','#f6f5ef','#bebcb4'],
  ['Watercolour','glow','#f9e1eb','#b4d9ed','#fff4d4'],['Terrazzo','stars','#f2e8dc','#a15542'],
  ['Sand','grain','#dfcba6','#958465'],['Denim','stripes','#264b7c','#39659b'],
  ['Light Wood','lines','#d1ae7b','#a07850'],['Crumpled Paper','lines','#f6f5f0','#dcd8d0'],
  ['Grainy Gradient','grain','#f0ab9e','#ab93df','#f4c0bb'],
]
const plain = [
  ['Cream Grid','grid','#fff6db','#e3cfa2'],['Yellow Card Grid','card','#faf4de','#f7df76'],['Studio Grid','grid','#f5f1eb','#e2d9cd'],
  ['Centre Circle','shapes','#f6f6f4','#e5e3e1'],['Soft Arch','arch','#fbf7ef','#eee5d8'],['Corner Circles','shapes','#f6f9fc','#dae7f5'],
  ['Floor Shadow','floor','#f5f5f5','#8f8e8f'],['Horizon','horizon','#f9f8f5','#e9e6e1'],['Solid Color','solid','#111826','#111826'],
  ['Checks','checks','#fff','#e1e5ed'],['Grid Paper','grid','#f8fbff','#bad5fa'],
  ['Stripes','stripes','#13203a','#f8d43e'],['Notebook','notebook','#fffdf8','#a6caeb'],['Gradient','wash','#615ef5','#e64392'],
  ['Soft Glow','glow','#111a2e','#385472'],['Two-Tone','horizon','#fff','#151c2d'],['Diagonal Split','split','#ff791a','#1e283a'],
  ['Polka Dots','dots','#fff0f8','#f169a4'],['Dot Grid','dots','#f8fafc','#a0aaba'],['Pinstripe','vertical','#202c3e','#53637c'],
  ['Gingham','checks','#fff4eb','#ee7977'],['Zigzag','zigzag','#effcff','#16a8c7'],
  ['Framed','frame','#f5f4f3','#191e25'],['Spotlight','glow','#151519','#9c9c9a'],['Vignette','glow','#d2d0cd','#ffffff'],
  ['Centre Panel','card','#eae4fc','#ffffff'],['Duo Circles','shapes','#fff5eb','#ffc39a','#f6a9ca'],['Window Light','stripes','#ded5c7','#eee6d9'],
  ['Pedestal','floor','#efe7dd','#fff'],['Rising Sun','sun','#fdf6eb','#fac990'],['Soft Wave','waves','#eafeff','#bbf3f6','#83e5ed'],
  ['Warm Glow','glow','#ffd4a9','#fff8df'],['Mint Mist','glow','#bcf5ed','#eafff9'],
  ['Rose Mist','glow','#f9b8c9','#ffeaf0'],['Corner Light','glow','#e2e2e8','#ffffff'],['Top Light','glow','#19191f','#585860'],
  ['Sky Fade','wash','#d8efff','#ffffff'],['Sand','wash','#f2e9d9','#d9c8aa'],['Dusk','wash','#343281','#171432'],
  ['Blue Dusk','glow','#131930','#4348c2'],['Teal Mist','glow','#246e79','#78c1c1'],['Studio Sweep','floor','#eeeae4','#acaa9f'],
  ['Iso Grid','zigzag','#121d33','#415c86'],
]
export const canvasBackgrounds = [['Animated',animated],['Textures',textures],['Static',plain]].flatMap(([group, items]) =>
  items.map(([name,type,base,ink,accent]) => ({
    id:group.toLowerCase()+'-'+name.toLowerCase().replaceAll(' ','-'), group, name, type, base, ink, accent,
  })))
const byId = new Map(canvasBackgrounds.map(item => [item.id,item]))
export const canvasInset = .075
export const isRaster = value => typeof value === 'string' && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
export const hasCanvasArtwork = canvas => Boolean(canvas?.background || canvas?.backgroundImage || canvas?.backgrounds?.length || canvas?.overlay || canvas?.overlays?.length)
export function backgroundAt(canvas,ms,overlay=false) {
  const clip=canvas?.backgrounds?.findLast(item=>(item.placement==='overlay')===overlay&&ms>=item.start&&ms<item.end)
  return clip ? {id:clip.background,image:clip.image,color:clip.color,opacity:clip.opacity} : overlay?{}:{id:canvas?.background,image:canvas?.backgroundImage,color:canvas?.color}
}
export const overlayFont = (font, uploaded) => font === 'uploaded' && uploaded
  ? uploadedFontChoice(uploaded) : typefaces.includes(font) ? fontChoice(font) : undefined
export const overlayFontFor = (item,style) => overlayFont(item.font,projectFont(style,item.fontId))

export function backgroundArtwork(id, serial, ms, solid) {
  const item = byId.get(id)
  if (!item) return ''
  const {type,ink,accent,group} = item
  const base = id === 'static-solid-color' && /^#[\da-f]{6}$/i.test(solid || '') ? solid : item.base
  const t = group === 'Animated' ? (ms % 8000) / 8000 * Math.PI * 2 : 0
  const x = Math.sin(t)*17
  const y = (1-Math.cos(t))*13
  const full = `<rect width="100" height="100" fill="${base}"/>`
  const drawPattern = (name, content, size=9) => full + `<defs><pattern id="${serial}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="translate(${x} ${y})${name}">${content}</pattern></defs><rect width="100" height="100" fill="url(#${serial})"/>`
  if (type === 'glow' || type === 'wash') {
    const tag = type === 'glow' ? 'radialGradient' : 'linearGradient'
    const axes = type === 'glow' ? `cx="${43+x}%" cy="${39+y}%" r="75%"` : `x1="${23+x}%" x2="${66-x}%" y2="100%"`
    return `<defs><${tag} id="${serial}" ${axes}><stop stop-color="${ink}"/><stop offset=".56" stop-color="${accent || ink}"/><stop offset="1" stop-color="${base}"/></${tag}></defs><rect width="100" height="100" fill="url(#${serial})"/>`
  }
  if (['grid','vertical','notebook','dots','checks','stripes','zigzag'].includes(type)) {
    const patterns = {
      grid:`<path d="M9 0H0V9" stroke="${ink}" stroke-width=".6" fill="none"/>`,
      vertical:`<path d="M0 0V9" stroke="${ink}" stroke-width="1.5"/>`,
      notebook:`<path d="M0 8H9" stroke="${ink}" stroke-width=".7"/>`,
      dots:`<circle cx="4" cy="4" r="1" fill="${ink}"/>`,
      checks:`<path d="M0 0H4.5V4.5H0zM4.5 4.5H9V9H4.5z" fill="${ink}"/>`,
      stripes:`<rect width="4" height="9" fill="${ink}"/>`,
      zigzag:`<path d="M0 4L2.25 1l2.25 3 2.25-3L9 4M0 8l2.25-3 2.25 3 2.25-3L9 8" stroke="${ink}" stroke-width="1" fill="none"/>`,
    }
    return drawPattern(type === 'stripes' ? ' rotate(45)' : '',patterns[type]) +
      (type === 'notebook' ? '<path d="M17 0V100" stroke="#ed9b9a" stroke-width=".7"/>' : '')
  }
  if (type === 'grain') return full + `<defs><filter id="${serial}"><feTurbulence type="fractalNoise" baseFrequency=".58" numOctaves="3" seed="13"/></filter></defs><rect width="100" height="100" filter="url(#${serial})" opacity=".28"/><rect width="100" height="100" fill="${ink}" opacity=".2"/>`
  if (type === 'rays') return full + `<g fill="${ink}" transform="rotate(${x} 50 50)">${Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30} 50 50)" d="M50 50 39 -40 58 -40Z"/>`).join('')}</g><circle cx="50" cy="50" r="9" fill="${accent||base}" opacity=".35"/>`
  if (type === 'stars' || type === 'bokeh') return full + Array.from({length:type === 'stars' ? 58 : 24},(_,i) =>
    `<circle cx="${(i*47.23+10+x)%110}" cy="${(i*29.41+20+y)%105}" r="${type === 'stars' ? .25+i%3*.38 : 2+i%6*1.7}" fill="${i%2 ? ink : accent||ink}" opacity="${type === 'stars' ? .72 : .25}"/>`).join('')
  if (type === 'waves' || type === 'lines') return full + Array.from({length:type === 'waves' ? 3 : 14},(_,i) => {
    const h = type === 'waves' ? 64+i*8 : 6+i*7
    const curve = `M-10 ${h}Q${18+x} ${h+11} 50 ${h}T110 ${h+4}`
    return type==='waves' ? `<path d="${curve}V110H-10Z" fill="${i%2 ? ink : accent||ink}" opacity=".65"/>`
      : `<path d="${curve}" stroke="${i%3===0 ? accent||ink : ink}" stroke-width=".65" fill="none"/>`
  }).join('')
  if (type === 'rings' || type === 'orbit') return full + `<g fill="none" stroke="${ink}" stroke-width=".7">${Array.from({length:type==='orbit' ? 1 : 5},(_,i)=>`<circle cx="50" cy="50" r="${type==='orbit' ? 24 : 5+i*8+y*.2}"/>`).join('')}</g>` +
    (type==='orbit' ? `<circle cx="${50+24*Math.cos(t)}" cy="${50+24*Math.sin(t)}" r="2" fill="${ink}"/>` : '')
  const shapes = {
    shapes:`<circle cx="${33+x}" cy="${44+y}" r="23" fill="${ink}"/><circle cx="${66-x}" cy="${69-y}" r="16" fill="${accent||ink}" opacity=".7"/>`,
    square:`<rect x="34" y="34" width="32" height="32" fill="none" stroke="${ink}" transform="rotate(${x*4} 50 50)"/>`,
    scan:`<path d="M0 ${47+y}H100" stroke="${ink}" stroke-width="2"/>`,
    horizon:`<rect y="60" width="100" height="40" fill="${ink}"/>`,
    split:`<path d="M0 100 100 10V100Z" fill="${ink}"/>`,
    arch:`<path d="M19 100V49a31 31 0 0 1 62 0v51Z" fill="${ink}"/>`,
    card:`<rect x="12" y="14" width="76" height="72" rx="4" fill="${ink}"/>`,
    frame:`<rect x="7" y="6" width="86" height="88" fill="none" stroke="${ink}"/>`,
    sun:`<circle cx="52" cy="106" r="38" fill="${ink}"/>`,
    floor:`<ellipse cx="50" cy="78" rx="29" ry="4" fill="${ink}" opacity=".65"/>`,
    torn:`<path d="M0 9 31 4l20 5 21-5 28 6v81l-25 5-25-6-30 6-20-5Z" fill="${ink}"/>`,
    retro:`<circle cx="50" cy="45" r="17" fill="${accent}"/><path d="M0 59H100M0 65H100M0 77H100M0 98H100M50 58L0 100M50 58L30 100M50 58V100M50 58L78 100M50 58L100 100" stroke="${ink}" stroke-width="1.1"/>`,
  }
  return full + (shapes[type] || '')
}

// Older overlays were saved as WebP before we stored their dimensions.
function imageRatio(image) {
  if (image.width && image.height) return image.width/image.height
  if (image.data.startsWith('data:image/png;base64,') && image.data.length>=54) {
    const bytes=atob(image.data.slice(22,54))
    const size=i=>bytes.charCodeAt(i)*16777216+bytes.charCodeAt(i+1)*65536+bytes.charCodeAt(i+2)*256+bytes.charCodeAt(i+3)
    return size(16)/size(20)
  }
  if (!image.data.startsWith('data:image/webp;base64,') || image.data.length<71) return null
  const bytes = atob(image.data.slice(23,71))
  const u16 = i=>bytes.charCodeAt(i) + 256*bytes.charCodeAt(i+1)
  const u24 = i=>u16(i) + 65536*bytes.charCodeAt(i+2)
  switch (bytes.slice(12,16)) {
    case 'VP8X': return (1+u24(24))/(1+u24(27))
    case 'VP8 ': return (u16(26)&16383)/(u16(28)&16383)
    case 'VP8L': return (1+(u16(21)&16383))/(1+(u24(22)>>6&16383))
    default: return null
  }
}

let measurement
function textWidth(line,family,weight,size) {
  if (typeof document!=='undefined') {
    measurement ??= document.createElement('canvas').getContext('2d')
    measurement.font = `${weight} ${size*10}px ${family}`
    return measurement.measureText(line).width/10
  }
  return Array.from(line).length*size*.62
}

export function canvasArtwork(canvas, serial, ms, aspect = 1, fontStyle = undefined, overlayIndex = 0) {
  if (!canvas) return ''
  const parts = []
  for(const [index,background] of [backgroundAt(canvas,ms),backgroundAt(canvas,ms,true)].entries()){
    if(!background.id&&!isRaster(background.image?.data))continue
    const layerId=serial+'-background-'+index
    const inset = canvasInset*100
    const art = isRaster(background.image?.data)
      ? `<image href="${background.image.data}" width="${100*aspect}" height="100" transform="scale(${1/aspect} 1)" preserveAspectRatio="xMidYMid slice"/>`
      : backgroundArtwork(background.id, layerId+'-art', ms, background.color)
    if(index){parts.push(`<g opacity="${(background.opacity??45)/100}">${art}</g>`);continue}
    const edge = 100-inset
    const radius = (edge-inset)*.07
    const cutout = `M${inset+radius} ${inset}H${edge-radius}Q${edge} ${inset} ${edge} ${inset+radius}V${edge-radius}Q${edge} ${edge} ${edge-radius} ${edge}H${inset+radius}Q${inset} ${edge} ${inset} ${edge-radius}V${inset+radius}Q${inset} ${inset} ${inset+radius} ${inset}Z`
    parts.push(`<defs><clipPath id="${layerId}"><path clip-rule="evenodd" d="M0 0H100V100H0Z${cutout}"/></clipPath></defs><g clip-path="url(#${layerId})">${art}</g>`)
  }
  const image = canvas.overlay
  if (isRaster(image?.data) && [image.x,image.y,image.size].every(Number.isFinite)) {
    parts.push(`<image href="${image.data}" x="${(image.x-image.size/2)*aspect}" y="${image.y-image.size/2}" width="${image.size*aspect}" height="${image.size}" transform="scale(${1/aspect} 1)" preserveAspectRatio="xMidYMid meet"/>`)
  }
  const escape = value=>value.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]))
  for (const [offset,item] of (canvas.overlays ?? []).entries()) {
    const index = overlayIndex + offset
    if (ms<item.start || ms>=item.end || ![item.x,item.y,item.size].every(Number.isFinite)) continue
    const pose = cueMotion(item,ms,item.start,item.end,1000)
    const uid = serial+'-overlay-'+index
    const place = overlayPlacement(item,canvas.overlayGroups,ms,aspect)
    const x = place.x*aspect
    const size = item.size
    const color = /^#[0-9a-f]{6}$/i.test(item.color || '') ? item.color : '#ffffff'
    let content = ''
    if (item.kind==='shape') {
      const width=item.shape==='rectangle'?size*1.5:size
      content=shapeArtwork(item.shape,width,size,color)
    } else if (item.kind==='image' && isRaster(item.image?.data)) {
      const measured = imageRatio(item.image)
      const ratio = Number.isFinite(measured) && measured>0 ? measured : null
      const width = ratio ? Math.min(size*aspect,size*ratio) : size*aspect
      const height = ratio ? width/ratio : size
      const effect = imageTreatment(item.imageEffect,ms-item.start)
      content = `<g transform="${effect.transform ?? ''}"><image href="${item.image.data}" x="${-width/2}" y="${-height/2}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" style="filter:${effect.filter ?? 'none'}"/></g>`
      const feather=item.feather
      const edges=featherGradients(feather)
      if(edges.length){
        const alpha=uid+'-alpha'
        const image=content
        const definitions='<mask id="'+alpha+'" mask-type="alpha">'+image+'</mask>'
        let tinted=image
        for(const {key} of edges){
          const edge=uid+'-'+key
          const axis=['top','bottom'].includes(key)?'y':'x'
          const reverse=['bottom','right'].includes(key)
          const start=reverse?'100%':'0%',end=reverse?(100-feather.distance)+'%':feather.distance+'%'
          const coordinates=axis==='x'?'x1="'+start+'" x2="'+end+'"':'x1="0%" x2="0%" y1="'+start+'" y2="'+end+'"'
          const rect='x="'+(-width/2)+'" y="'+(-height/2)+'" width="'+width+'" height="'+height+'"'
          tinted='<defs><linearGradient id="'+edge+'-tint" '+coordinates+'><stop stop-color="'+(feather.color??'#000000')+'" stop-opacity="'+feather.intensity/100+'"/><stop offset="1" stop-color="'+(feather.color??'#000000')+'" stop-opacity="0"/></linearGradient><linearGradient id="'+edge+'-fade" '+coordinates+'><stop stop-color="white" stop-opacity="'+(1-feather.intensity/100)+'"/><stop offset="1" stop-color="white"/></linearGradient><mask id="'+edge+'"><rect '+rect+' fill="url(#'+edge+'-fade)"/></mask></defs><g mask="url(#'+edge+')">'+tinted+'<rect '+rect+' mask="url(#'+alpha+')" fill="url(#'+edge+'-tint)"/></g>'
        }
        content='<defs>'+definitions+'</defs>'+tinted
      }
    } else if (typeof item.text==='string') {
      const face = overlayFontFor(item,fontStyle)
      const family = [face?.family,'Noto Sans Telugu','sans-serif'].filter(Boolean).map(name=>name==='sans-serif'?name:`'${name}'`).join(',')
      const weight = face?.weight ?? 700
      const lines = overlayTextAt(item,ms).split('\n')
      const step = 1.22*size
      const top = -(lines.length-1)*step/2
      if (item.textBackground) {
        const width = Math.max(...lines.map(line=>textWidth(line,family,weight,size)))+size*.9
        const height = step*lines.length+size*.25
        content += textBackgroundArtwork(item.textBackground,uid+'-back',-width/2,-height/2,width,height)
      }
      content += `<text text-anchor="middle" dominant-baseline="central" font-family="${family}" font-weight="${weight}" font-size="${size}" fill="${color}">${lines.map((line,i)=>`<tspan x="0" y="${top+i*step}">${escape(line)}</tspan>`).join('')}</text>`
    }
    const clip = pose.reveal<1 ? `<defs><clipPath id="${uid}"><rect x="${-50*aspect}" y="-100" width="${100*aspect*pose.reveal}" height="200"/></clipPath></defs>` : ''
    parts.push(`<g data-timed-overlay="${index}" opacity="${pose.opacity*place.opacity}" transform="scale(${1/aspect} 1) translate(${x+pose.x*size*.35} ${place.y+pose.y*size*.35}) rotate(${pose.rotation+place.rotation+(item.rotation??0)}) skewX(${place.shear}) scale(${pose.sx*place.sx} ${pose.sy*place.sy})" ${pose.blur ? `style="filter:blur(${pose.blur*size*.15}px)"` : ''}>${clip}<g ${clip?`clip-path="url(#${uid})"`:''}><g data-overlay-content="" transform="scale(${(item.widthScale??100)/100} ${(item.heightScale??100)/100})">${content}</g></g></g>`)
  }
  return parts.join('')
}
