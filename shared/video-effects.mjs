import {backgroundEffects} from './background-effects.mjs'
import {reelTransitions} from './reel-transitions.mjs'
import { gradeIds, longEffectGroups, longEffectLook } from './long-video-effects.mjs'
import {cueMotion} from './caption-transitions.mjs'
import {referenceGrade} from './reference-grades.mjs'

export const effectEnter = [['none','Cut in'],['up','Slide up'],['down','Slide down'],['from-left','Slide right'],
  ['from-right','Slide left'],['zoom','Zoom reveal'],['soft-focus','Focus in'],['silk-rise','Silk rise'],['push','Gentle push']]
export const effectExit = [['none','Cut out'],['fade','Fade out'],['up','Slide up'],['down','Slide down'],['to-left','Slide left'],
  ['to-right','Slide right'],['shrink','Shrink out'],['soft-focus','Defocus'],['silk-rise','Silk lift'],['push','Gentle pull']]

export const layouts = [
  ['video-boxed','Video boxed'], ['framed-card','Framed card'], ['face-bubble','Face bubble'], ['mobile-phone','Mobile phone'],
  ['film-grain','Film Grain'], ['motivation-box','Motivation Box'], ['cinema-window','Cinema Window'],
  ['polaroid','Polaroid'], ['offset-editorial','Offset Editorial'], ['upper-split','Upper Split'],
  ['lower-split','Lower Split'], ['floating-card','Floating Card'], ['neon-frame','Neon Frame'], ['soft-spotlight','Soft Spotlight'],
  ['rounded-quote','Rounded Quote'], ['portrait-collage','Portrait Collage'], ['torn-headline','Torn Headline'],
  ['velvet-portal','Velvet Portal'], ['film-postcard','Film Postcard'], ['aurora-window','Aurora Window'],
]
export const shortVideoEffects = [
  ['invert-flash','Invert Flash'], ['flash','Flash'], ['zoom','Zoom'], ['shake','Shake'], ['nudge','Nudge'],
  ['bounce','Bounce'], ['colour','Colour'], ['cinema-bars','Cinema Bars'], ['rainbow','Rainbow'], ['blur-pulse','Blur Pulse'],
  ['vibrant','Vibrant'], ['tilt','Tilt'], ['film-look','Film Look'], ['whip-pan','Whip Pan'], ['ken-burns','Ken Burns'],
  ['breathe','Breathe'], ['glitch','Glitch'], ['fire-flash','Fire Flash'], ['torch','Torch'], ['fade','Fade'],
  ['bottom-vignette','Bottom Vignette'], ['color-wash','Color Overlay'],
  ['chroma-green','Green Chroma Key'], ['chroma-blue','Blue Chroma Key'], ['chroma-custom','Multi-color Chroma Key'],
  ['camera-parallax','Camera Parallax'], ['camera-push','Camera Zoom In'], ['camera-pull','Smooth Zoom Out'],
]
const flashDefinitions = [
  ['white-bloom','White Bloom','radial-gradient(ellipse,#fff 0%,#eefdff 36%,transparent 78%)',.88,1,.50,9],
  ['warm-shutter','Warm Shutter','#ffedbb',.70,1,.30,21],
  ['ice-burst','Ice Burst','radial-gradient(circle at 35% 32%,#f3fdff,#6ecbff 52%,transparent 80%)',.65,1,.38,7],
  ['pink-leak','Pink Light Leak','linear-gradient(110deg,#fa4cc2,transparent 64%)',.79,1,.50,6],
  ['amber-leak','Amber Light Leak','linear-gradient(240deg,#ffbe58,#f85129 23%,transparent 62%)',.75,1,.65,5],
  ['blue-shutter','Blue Shutter','#76a7ff',.66,1,.66,18],
  ['mint-flare','Mint Flare','radial-gradient(ellipse at 75% 74%,#c1ffde,#27de9c 35%,transparent 72%)',.65,1,.56,7],
  ['sun-edge','Sun Edge','linear-gradient(20deg,#fff5c7,#fa8e41 24%,transparent 62%)',.82,1,.38,12],
  ['violet-bloom','Violet Bloom','radial-gradient(ellipse,#e6ceff,#9d47ed 45%,transparent 77%)',.72,1,.54,10],
  ['ruby-sweep','Ruby Sweep','linear-gradient(128deg,transparent 23%,#ff3861 55%,transparent 75%)',.79,1,.57,9],
  ['golden-double','Golden Double','#ffd681',.7,2,.38,19],
  ['silver-double','Silver Double','linear-gradient(150deg,#fff,#c6e9ff)',.65,2,.54,25],
  ['rose-double','Rose Double','radial-gradient(ellipse at 15% 70%,#fff5f7,#ff6ba2 49%,transparent 74%)',.75,2,.48,13],
  ['cyan-rim','Cyan Rim','radial-gradient(ellipse,transparent 24%,#46e3fb 83%)',.83,1,.62,9],
  ['diamond-sweep','Diamond Sweep','linear-gradient(112deg,transparent 25%,#f4f9ff 49%,transparent 72%)',.93,1,.44,22],
  ['cream-wash','Cream Wash','#fff1d7',.42,1,.55,4],
  ['neon-cross','Neon Cross','linear-gradient(145deg,#f051fe,transparent 56%,#2ce2ff)',.83,2,.47,16],
  ['red-edge','Red Edge','radial-gradient(ellipse,transparent 35%,#ff2531 92%)',.77,1,.39,13],
  ['daylight-kick','Daylight Kick','linear-gradient(180deg,#fff,transparent 75%)',.84,1,.66,15],
  ['iris-burst','Iris Burst','radial-gradient(circle at 45% 50%,#fff 8%,#b397ff 34%,transparent 70%)',.88,1,.5,27],
]
export const flashEffects = flashDefinitions.map(([id,label]) => ['flash-'+id,label])
const flashes = new Map(flashDefinitions.map(([id,,...settings]) => ['flash-'+id,settings]))
export const videoEffects = [...backgroundEffects,...shortVideoEffects,...flashEffects,...reelTransitions.map(([id,label])=>[id,label]),...longEffectGroups.flatMap(group=>group.items)]
export const effectIds = [...layouts, ...videoEffects].map(([id]) => id)
export const layoutIds = new Set(layouts.map(([id]) => id))
export const chromaKeys = new Set(['chroma-green','chroma-blue','chroma-custom'])
export const effectFilter = (look,id,gradeId,customId) => [look.chroma === 'custom' ? customId && `url(#${customId})` : look.chroma && `url(#${id}-${look.chroma})`,
  look.referenceGrade && gradeId && `url(#${gradeId})`,look.media.filter!=='none' && look.media.filter].filter(Boolean).join(' ') || 'none'
export function chromaFilters(id) {
  return [['green','-3 6 -3'],['blue','-3 -3 6']].map(([name,channels])=>
    `<filter id="${id}-${name}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${channels} 0 -.42" result="key"/><feComposite in="SourceGraphic" in2="key" operator="out"/></filter>`).join('')
}
export const collageTiles = [[0,0,124,104,.34,.38,1],[0,108,124,104,.64,.56,1.25],[128,0,160,212,.5,.35,1.14]]
const percent = value => (100 * value).toFixed(3) + '%'
const clamp = value => Math.min(1, Math.max(0, value))
const ease = number => { const t = clamp(number); return t * t * (3 - 2 * t) }

// The four values describe a video window as fractions of the output frame.
const newLayouts = {
  'motivation-box': {box:[.09,.27,.82,.46], background:'linear-gradient(160deg,#1c212a,#090b11)', radius:.065, border:'#ffffff28'},
  'cinema-window': {box:[0,.31,1,.38], background:'#080709'},
  polaroid: {box:[.15,.135,.70,.66], background:'#d5c6ad', radius:.009, border:'#fff8e9', trim:.028},
  'offset-editorial': {box:[.14,.10,.86,.76], background:'linear-gradient(152deg,#4b2a2d,#180f19)', radius:.02, crop:'40% 38%'},
  'upper-split': {box:[0,0,1,.60], background:'linear-gradient(160deg,#263947,#121a25)', crop:'50% 30%'},
  'lower-split': {box:[0,.40,1,.60], background:'linear-gradient(145deg,#4b3a28,#1c1310)', crop:'50% 44%'},
  'floating-card': {box:[.155,.15,.69,.70], background:'linear-gradient(150deg,#352341,#151123)', radius:.038, tilt:-4, border:'#f8e7ff80'},
  'neon-frame': {box:[.085,.095,.83,.81], background:'linear-gradient(140deg,#0c3537,#0e112f)', radius:.048, border:'#36f5df', glow:'#32f5df91'},
  'soft-spotlight': {box:[.095,.135,.81,.73], background:'radial-gradient(ellipse at 50% 42%,#aa8c73,#30252a 72%)', radius:.12, crop:'50% 38%', spotlight:true},
  'rounded-quote': {box:[.055,.28,.89,.51],background:'#08080b',radius:.115,crop:'50% 43%',decor:'quote'},
  'portrait-collage': {box:[.06,.04,.88,.46],background:'#07070b',radius:.105,crop:'50% 38%',decor:'collage'},
  'torn-headline': {box:[0,0,1,1],background:'#101016',decor:'torn'},
  'velvet-portal': {box:[.12,.105,.76,.66],background:'radial-gradient(ellipse at 48% 25%,#792e64,#1d0e2e 76%)',radius:.24,border:'#eab0d380',trim:.008,crop:'50% 38%'},
  'film-postcard': {box:[.12,.14,.76,.66],background:'linear-gradient(148deg,#dfd6af,#7c5950)',radius:.014,tilt:3,border:'#fff4d2',trim:.032},
  'aurora-window': {box:[.07,.20,.86,.58],background:'linear-gradient(154deg,#0d332f,#141726 52%,#3a1264)',border:'#91f4cf88',glow:'#a685f499',radius:.088},
}

export function videoLook(clips, ms, width, height, mask = false) {
  const active = clips.filter(clip => ms >= clip.start && ms < clip.end)
  const layout = active.reduce((latest, clip) => layoutIds.has(clip.type) && clip.type!=='film-grain' && (!latest || clip.start >= latest.start) ? clip : latest, undefined)
  const grade = active.findLast(clip=>gradeIds.has(clip.type))
  const amount = clip => (ms - clip.start) / (clip.end - clip.start)
  const motionFor = clip => clip.enter || clip.exit
    ? cueMotion({in:clip.enter??'soft-focus',out:clip.exit??'fade'},ms,clip.start,clip.end,1000)
    : null
  let x = 0, y = 0, scale = 1, angle = 0, brightness = 1, saturate = 1, hue = 0, contrast = 1, blur = 0, invert = 0, sepia = 0
  let overlay = '', opacity = 0, bars = 0, bottom = 0, bottomColor = '#10091c', chroma
  let grain = null, wash = '#ff2618', washOpacity = 0
  const tint = (color, alpha) => { if (alpha >= opacity) { overlay = color; opacity = alpha } }
  for (const clip of active) {
    const t = amount(clip)
    const p = Math.sin(t * Math.PI)
    const a = .5 - .5 * Math.cos(2 * Math.PI * t)
    const attack = Math.pow(p, 7)
    const flash = flashes.get(clip.type)
    if (flash) {
      if (!mask) {
        const [paint, strength, count, peak, sharpness] = flash
        const pulse = Math.exp(-((t-peak)**2) * sharpness*6)
        const second = count === 2 ? Math.exp(-((t-peak-.21)**2) * sharpness*7)*.76 : 0
        const power = Math.max(pulse,second) * ease(Math.min(t,1-t)*12)
        tint(paint, power*strength)
        brightness += power*.17
      }
      continue
    }
    const look = longEffectLook(clip.type)
    if (look) {
      if (gradeIds.has(clip.type) && grade!==clip) continue
      const elapsed = (ms-clip.start)/1000
      const motion=motionFor(clip)
      const strength = motion?.opacity ?? (grade===clip ? 1 : ease(Math.min(t,1-t)*(clip.end-clip.start)/300))
      const blend = value => 1+(value-1)*strength
      const drift = .72+.28*Math.sin(elapsed*1.7 + .9)
      if(motion){
        x+=motion.x*.08;y+=motion.y*.07
        scale*=1+(1-motion.sx)*.2
        if(!mask)blur+=motion.blur*12
      }
      if (look.gate) {
        x += Math.sin(elapsed*15)*.006*look.gate*strength
        y += Math.sin(elapsed*11)*.004*look.gate*strength
        scale *= 1+.026*look.gate*strength
      }
      if (mask) continue
      brightness *= blend(look.brightness??1)
      contrast *= blend(look.contrast??1)
      saturate *= blend(look.saturate??1)
      hue += (look.hue??0)*strength
      sepia += (look.sepia??0)*strength
      blur += (look.blur??0)*strength
      if (look.flicker) brightness += Math.sin(elapsed*29)*look.flicker*strength
      if (look.bars) bars = Math.max(bars,look.bars*strength)
      if (look.tint) tint(look.tint,look.opacity*strength*(look.drift ? 1+(drift-1)*look.drift : 1))
      if (look.grain && (grain?.opacity??0)<look.grain*strength) {
        const tick = Math.floor(elapsed*24)
        grain = {opacity:look.grain*strength,backgroundPosition:`${tick*37%121}px ${tick*61%149}px`,
          backgroundSize:`${Math.max(36,Math.min(width,height)*.23)}px`}
      }
      continue
    }
    switch (clip.type) {
      case 'invert-flash': invert = Math.max(invert, attack); brightness += attack * .3; break
      case 'flash': tint('#fff', attack * .88); break
      case 'zoom': scale *= 1 + a * .23; break
      case 'shake': x += Math.sin(t * Math.PI * 22) * p * .025; y += Math.cos(t * Math.PI * 18) * p * .014; scale *= 1 + p * .035; break
      case 'nudge': x += Math.sin(t * Math.PI * 2) * p * .05; scale *= 1 + p * .08; break
      case 'bounce': y -= Math.abs(Math.sin(t * Math.PI * 3)) * p * .047; scale *= 1 + p * .08; break
      case 'colour': saturate *= 1 - a * .96; contrast *= 1 + a * .24; break
      case 'cinema-bars': bars = Math.max(bars, ease(Math.min(t,1-t) * 8) * .11); break
      case 'rainbow': hue += Math.sin(t * Math.PI * 2) * 130 * p; saturate *= 1 + p * .8; break
      case 'blur-pulse': blur += a * 13; break
      case 'vibrant': saturate *= 1 + a * .66; contrast *= 1 + a * .2; break
      case 'tilt': angle += Math.sin(t * Math.PI * 2) * p * 10; scale *= 1 + p * .12; break
      case 'film-look': sepia += a * .35; saturate *= 1 - a * .23; tint('radial-gradient(ellipse, transparent 42%, #2a1608)', a * .54); break
      case 'film-grain': {
        sepia += p*.38
        saturate *= 1-p*.18
        contrast *= 1+p*.16
        tint('radial-gradient(ellipse,transparent 28%,#261507)',p*.50)
        const tick=Math.floor((ms-clip.start)*.024)
        grain={opacity:p*.27,backgroundPosition:`${tick*29%117}px ${tick*43%131}px`,backgroundSize:`${Math.max(36,Math.min(width,height)*.23)}px`}
        break
      }
      case 'whip-pan': x += Math.sin(t * Math.PI * 2) * p * .23; blur += p * 7; scale *= 1 + p * .2; break
      case 'ken-burns': scale *= 1 + p * .17; x += Math.sin(t * 2 * Math.PI) * p * .035; y -= p * .027; break
      case 'breathe': scale *= 1 + a * .075; brightness += a * .08; break
      case 'glitch': x += Math.sign(Math.sin(t * 46)) * p * .015; hue += Math.sin(t * 49) * p * 59; tint('repeating-linear-gradient(0deg, #d318ff55 0 1px, transparent 1px 6px)', p * .69); break
      case 'fire-flash': tint('radial-gradient(ellipse at 50% 90%, #ffb243, #e53713)', attack * .7); break
      case 'torch': tint('radial-gradient(circle at 52% 42%, transparent 14%, #090a13 74%)', p * .87); break
      case 'fade': tint('#000', a * .88); break
      case 'bottom-vignette': {
        const strength = ease(Math.min(t,1-t)*(clip.end-clip.start)/350)*.84
        if (strength>=bottom) {bottom=strength;bottomColor=clip.vignetteColor ?? '#10091c'}
        break
      }
      case 'color-wash': if (!mask) {wash=clip.tintColor??'#ff2618';washOpacity=(clip.tintOpacity??35)/100} break
      case 'chroma-green': case 'chroma-blue': case 'chroma-custom': if (!mask) chroma=clip.type.slice(7); break
      case 'camera-parallax': {
        const k=ease(Math.min(t,1-t)*5)
        x+=Math.sin(t*Math.PI*2)*.045*k; y-=.022*k; scale*=1+.14*k
        if(!mask)blur+=2.8*k
        break
      }
      case 'camera-push': scale*=1+.28*ease(Math.min(t*1.45,(1-t)*5)); break
      case 'camera-pull': scale*=1+.34*(1-ease(t)); break
    }
  }
  let box = {x:0,y:0,w:1,h:1}, radius = '0', background = '#000', border = '', shadow = '', objectPosition = '50% 50%'
  const key = active.findLast(clip=>chromaKeys.has(clip.type))
  if(key?.backgroundColor)background=key.backgroundColor
  let viewportTransform = 'none', decor = null
  if (layout) {
    const t = amount(layout)
    const motion=motionFor(layout)
    const p = motion?.opacity ?? ease(Math.min(t, 1 - t) / Math.min(.45, 450 / (layout.end - layout.start)))
    let target
    const design = newLayouts[layout.type]
    if (design) {
      const [x,y,w,h] = design.box
      target = {x,y,w,h}
      background = design.background ?? background
      const unit = Math.min(width,height) * p
      radius = (unit * (design.radius ?? 0)).toFixed(2) + 'px'
      if (!mask && design.decor && p > 0) decor = {kind:design.decor,opacity:p}
      if (design.crop) {
        const [x,y] = design.crop.split(' ').map(value => parseFloat(value) / 100)
        objectPosition = percent(.5 + (x-.5)*p) + ' ' + percent(.5 + (y-.5)*p)
      }
      if (design.tilt) viewportTransform = `rotate(${(design.tilt * p).toFixed(2)}deg)`
      if (!mask && p > 0 && design.background) shadow = [
        (layout.layoutBorder||design.border) && `0 0 0 ${unit * (design.trim ?? .008)}px ${layout.layoutBorder??design.border}`,
        design.glow && `0 0 ${unit * .055}px ${layout.layoutBorder??design.glow}`,
        `0 ${unit * .026}px ${unit * .075}px #0009`,
      ].filter(Boolean).join(', ')
      if (design.spotlight) tint('radial-gradient(ellipse at 50% 43%,transparent 32%,#1b1010)', p * .28)
    } else switch (layout.type) {
      case 'video-boxed': target={x:.1,y:.13,w:.8,h:.74}; background='#20223b'; border='#e9dba64d'; break
      case 'framed-card': target={x:.11,y:.14,w:.78,h:.72}; background='#584955'; border='#fce8d4'; break
      case 'face-bubble': {
        const diameter = Math.min(width,height) * .69
        const w=diameter/width,h=diameter/height
        target={x:clamp((layout.x??50)/100-w/2),y:clamp((layout.y??50)/100-h/2),w,h}
        target.x=Math.min(1-w,target.x); target.y=Math.min(1-h,target.y)
        background='#e7dcf7'; break
      }
      case 'mobile-phone': target=width>height?{x:.345,y:.08,w:.31,h:.84}:{x:.145,y:.06,w:.71,h:.88}; background='#262033'; border='#11101a'; break
    }
    if(target){
      const w=layout.layoutWidth==null?target.w:layout.layoutWidth/100
      const h=layout.layoutHeight==null?target.h:layout.layoutHeight/100
      const centerX=layout.x==null?target.x+target.w/2:layout.x/100
      const centerY=layout.y==null?target.y+target.h/2:layout.y/100
      target={x:Math.max(0,Math.min(1-w,centerX-w/2)),y:Math.max(0,Math.min(1-h,centerY-h/2)),w,h}
    }
    box={x:target.x*p,y:target.y*p,w:1+(target.w-1)*p,h:1+(target.h-1)*p}
    if(motion){
      box.x+=motion.x*.12;box.y+=motion.y*.10
      if(!mask)blur+=motion.blur*13
      if(motion.sx!==1)viewportTransform=`scale(${motion.sx}) ${viewportTransform==='none'?'':viewportTransform}`
    }
    if (!design) {
      if (layout.type === 'face-bubble') objectPosition = '50% ' + percent(.5 - p * .20)
      radius = layout.type==='face-bubble' ? percent(p/2) : percent(p * (layout.type==='mobile-phone' ? .06 : .035))
      if (!mask && p > 0) shadow = ((layout.layoutBorder??border) ? `0 0 0 ${Math.min(width,height)*p*(layout.type==='mobile-phone'?.023:.009)}px ${layout.layoutBorder??border}, ` : '') + `0 ${12*p}px ${36*p}px #0007`
    }
    if (layout.backgroundColor) background = layout.backgroundColor
    if (layout.radius != null) radius = percent(layout.radius * p / 100)
  }
  const camera = [x || y ? `translate(${percent(x)},${percent(y)})` : '', angle ? `rotate(${angle.toFixed(2)}deg)` : '',
    scale!==1 ? `scale(${scale.toFixed(4)})` : ''].filter(Boolean).join(' ') || 'none'
  const filter = mask ? 'none' : [
    brightness!==1 && `brightness(${brightness})`, saturate!==1 && `saturate(${saturate})`, hue!==0 && `hue-rotate(${hue}deg)`,
    contrast!==1 && `contrast(${contrast})`, blur!==0 && `blur(${blur * Math.min(width,height)/540}px)`,invert!==0 && `invert(${invert})`,
    sepia!==0 && `sepia(${Math.min(1,sepia)})`,
  ].filter(Boolean).join(' ') || 'none'
  const recipe=!mask && referenceGrade(grade?.type) ? grade : null
  const gradeAmount = recipe ? motionFor(recipe)?.opacity ?? 1 : 0
  return { layout:Boolean(layout), layoutClip:layout, replacementClip:!mask&&key?.backgroundAssetId?key:undefined, background:mask ? '#000' : background, overlay, opacity, wash, washOpacity, bars, bottom: mask ? 0 : bottom, bottomColor, chroma, chromaColors:key?.chromaColors, grain:mask ? null : grain, decor,
    referenceGrade:gradeAmount>0 ? recipe?.type : undefined,gradeAmount,
    viewport:{left:percent(box.x),top:percent(box.y),width:percent(box.w),height:percent(box.h),borderRadius:radius,boxShadow:shadow,transform:viewportTransform},
    media:{transform:camera, filter, objectPosition} }
}
