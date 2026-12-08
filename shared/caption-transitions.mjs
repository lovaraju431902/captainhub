export const entrances = [
  ['default','Default'], ['none','None'], ['pop','Pop In'], ['spring','Hormozi Spring'], ['slam','Slam'],
  ['zoom','Appear + Zoom'], ['up','Slide Up Fade'], ['down','Slide Down Fade'], ['from-left','Slide From Left'],
  ['from-right','Slide From Right'], ['bounce','Bounce Drop'], ['rotate','Rotate 3D'], ['blur','Blur Reveal'],
  ['flicker','Flicker'], ['type','Typewriter'], ['snap','Character Snap'], ['draw','Draw Path'],
  ['arc','Simple Arc'], ['wave','Smooth Wave'],
  ['silk-rise','Silk Rise'], ['soft-focus','Soft Focus'], ['drift','Diagonal Drift'],
  ['unfold','Soft Unfold'], ['wipe','Silk Wipe'], ['push','Gentle Push'],
]
export const exits = [
  ['none','None'], ['pop','Pop Out'], ['spring','Hormozi Spring Out'], ['slam','Slam Out'], ['up','Slide Up Fade Out'],
  ['down','Slide Down Fade Out'], ['to-left','Slide To Left'], ['to-right','Slide To Right'], ['bounce','Bounce Out'],
  ['rotate','Rotate 3D Out'], ['blur','Blur Out'], ['flicker','Flicker Out'], ['type','Typewriter Out'], ['snap','Snap Out'],
  ['fade','Fade Out'], ['shrink','Shrink Out'], ['drop','Drop Out'], ['spin','Spin Out'],
  ['silk-rise','Silk Lift Out'], ['soft-focus','Defocus'], ['drift','Diagonal Drift Out'],
  ['unfold','Soft Fold Out'], ['wipe','Silk Wipe Out'], ['push','Gentle Pull Out'],
]
export const defaultTransition = { in:'default', out:'none', word:false }
export const wordAnimations = [
  ['cinematic-lift','Cinematic Lift'], ['glide-in','Glide In'], ['lens-focus','Lens Focus'],
  ['soft-spring','Soft Spring'], ['ink-reveal','Ink Reveal'], ['hinge','Soft Hinge'],
  ['scale-fade','Scale Fade'], ['cascade','Alternating Glide'],
  ['velvet-drop','Velvet Drop'], ['orbit-settle','Orbit Settle'], ['parallax-slide','Parallax Slide'],
  ['shutter-rise','Shutter Rise'], ['elastic-focus','Elastic Focus'], ['pendulum','Pendulum'],
]
export const hasMotion = transition => Boolean(transition && (transition.in !== 'default' || transition.out !== 'none' || transition.word || transition.wordEffect))
export const identity = Object.freeze({opacity:1,x:0,y:0,sx:1,sy:1,rotation:0,blur:0,reveal:1,draw:0,smoothReveal:false})
const clamp = v => Math.max(0,Math.min(1,v))
const smooth = t => t*t*(3-2*t)
const back = t => 1 + 2.5 * (t - 1)**3 + 1.5 * (t - 1)**2
const silk = t => t*t*t*(10 + t*(-15 + 6*t))
const softTransitions = new Set(['silk-rise','soft-focus','drift','unfold','wipe','push'])

// Each profile defines an initial pose in ems, plus optional stagger and easing.
const letters = {
  'letter-feather': {label:'Feather Rise', y:.46, sy:.94},
  'letter-waterfall': {label:'Waterfall', y:-.72, order:'reverse'},
  'letter-breeze': {label:'Side Breeze', x:-.65, y:.13},
  'letter-crosswind': {label:'Crosswind', x:.64, rotation:11, order:'reverse'},
  'letter-diagonal': {label:'Diagonal Sweep', x:-.54, y:.56, rotation:-12},
  'letter-tumble': {label:'Soft Tumble', y:.35, rotation:-58, sx:.78, sy:.78},
  'letter-pulse': {label:'Pulse Bloom', sx:.28, sy:.28, easing:'spring'},
  'letter-inflate': {label:'Air Inflate', sx:1.48, sy:.46},
  'letter-focus': {label:'Focus Pull', blur:.36, sx:1.12, sy:1.12},
  'letter-mist': {label:'Drifting Mist', blur:.28, x:.34, y:-.34, order:'edges'},
  'letter-vertical': {label:'Vertical Unfold', sy:.08, y:.12},
  'letter-horizontal': {label:'Horizontal Unfold', sx:.06, rotation:9},
  'letter-shimmer': {label:'Shimmer Wipe', reveal:true, x:-.15},
  'letter-backwipe': {label:'Reverse Wipe', reveal:true, x:.18, order:'reverse'},
  'letter-ripple': {label:'Centre Ripple', y:.55, order:'centre', easing:'spring'},
  'letter-curtain': {label:'Closing Curtain', x:.5, direction:'edge', order:'edges'},
  'letter-step': {label:'Alternating Steps', y:.54, direction:'alternate'},
  'letter-zigzag': {label:'Zigzag Glide', x:.45, y:.32, rotation:18, direction:'alternate'},
  'letter-swing': {label:'Hanging Swing', rotation:36, y:-.16, easing:'spring', direction:'alternate'},
  'letter-flip': {label:'Card Flip', sx:.05, rotation:-19, blur:.085, order:'centre'},
  'letter-arc': {label:'Arc Landing', y:.42, path:'arc', rotation:-22},
  'letter-wave': {label:'Wave Landing', y:.35, path:'wave', rotation:12},
  'letter-gravity': {label:'Gravity Catch', y:-.92, easing:'spring', sy:1.18},
  'letter-glass': {label:'Glass Assemble', x:.3, y:-.23, sx:1.7, blur:.12, direction:'edge', order:'centre'},
  'letter-rack-focus': {label:'Rack Focus', blur:.56, sx:1.16, sy:1.16, duration:420},
  'letter-satin-blur': {label:'Satin Semi-Blur', blur:.095, y:.18, duration:350},
  'letter-morning-haze': {label:'Morning Haze', blur:.23, x:-.27, y:.38, order:'centre', duration:460},
  'letter-soft-lens': {label:'Soft Lens Glide', blur:.16, x:.62, sx:.94, order:'reverse'},
  'letter-diffusion': {label:'Diffusion Fade', blur:.32, sy:1.2, order:'edges', stagger:.68},
  'letter-crystal': {label:'Crystal Focus', blur:.44, sx:.86, sy:.86, y:-.17, order:'centre'},
  'letter-prism': {label:'Prism Defocus', blur:.19, x:.52, rotation:24, direction:'alternate'},
  'letter-dream': {label:'Dream Dissolve', blur:.38, path:'wave', y:.22, duration:470},
  'letter-velvet-focus': {label:'Velvet Focus', blur:.08, y:-.28, rotation:6, order:'reverse'},
  'letter-zoom-dolly': {label:'Dolly In', sx:.24, sy:.24, y:.28, duration:400},
  'letter-zoom-retreat': {label:'Zoom Retreat', sx:1.86, sy:1.86, blur:.15, order:'reverse'},
  'letter-centre-bloom': {label:'Centre Bloom', sx:.48, sy:.48, order:'centre', easing:'spring'},
  'letter-edge-zoom': {label:'Edge Zoom', sx:.65, sy:.65, x:.55, order:'edges',direction:'edge'},
  'letter-zoom-through': {label:'Zoom Through', sx:2.1, sy:2.1, y:-.43, blur:.24, duration:430},
  'letter-zoom-twist': {label:'Zoom Twist', sx:.42, sy:.42, rotation:33, direction:'alternate'},
  'letter-zoom-rise': {label:'Zoom Rise', sx:.72, sy:.63, y:.82, blur:.07, stagger:.42},
  'letter-zoom-accordion': {label:'Zoom Accordion', sx:1.46, sy:.68, rotation:-5, order:'centre'},
  'letter-zoom-halo': {label:'Halo Zoom', sx:.6, sy:.6, blur:.24, path:'arc', order:'edges'},
  'letter-studio-slide': {label:'Studio Slide', x:-.96, y:.04, blur:.06, duration:410},
  'letter-slow-shutter': {label:'Slow Shutter', reveal:true, sy:.38, y:.32, stagger:.7, duration:470},
  'letter-editorial-fold': {label:'Editorial Fold', sx:.14, sy:.8, rotation:14, order:'reverse'},
  'letter-silk-drop': {label:'Silk Drop', y:-.76, sx:1.05, sy:.88, blur:.07},
  'letter-pivot': {label:'Soft Pivot', rotation:43, x:.2, y:.16, direction:'edge',order:'centre'},
  'letter-split-reveal': {label:'Split Reveal', reveal:true, x:.38, direction:'edge',order:'centre'},
  'letter-page-turn': {label:'Page Turn', sx:.04, rotation:32, y:-.14, blur:.11, order:'reverse'},
  'letter-magnetic': {label:'Magnetic Glide', x:.79, y:.18, direction:'alternate',easing:'spring', stagger:.38},
  'letter-arc-zoom': {label:'Arc Zoom', path:'arc', sx:.58, sy:.73, x:-.38, rotation:-17},
  'letter-lantern': {label:'Lantern Sway', path:'wave', y:-.44, rotation:21, direction:'alternate'},
  'letter-float-in': {label:'Floating Reveal', x:.12, y:.57, path:'arc', blur:.12, duration:440},
  'letter-slate-wipe': {label:'Slate Wipe', reveal:true, x:-.53, sy:.64, rotation:-8, order:'edges'},
}
export const letterAnimations = Object.entries(letters).map(([id,{label}]) => [id,label])
export const isLetterAnimation = effect => Object.hasOwn(letters,effect)

const graphemeSegmenter = new Intl.Segmenter(undefined,{granularity:'grapheme'})
export const graphemeSlices = text => Array.from(graphemeSegmenter.segment(text))

export function letterAnimationPose(effect,at,start,end,captionEnd,index,count) {
  if (at < start) return null
  const options = letters[effect]
  const budget = Math.min(options.duration??390,Math.max(185,(end-start)*.95),Math.max(1,(captionEnd-start)*.85))
  if (at >= start+budget) return identity
  const position = count > 1 ? index/(count-1) : 0
  const order = options.order
  const distance = count > 1 ? Math.abs(index-(count-1)/2) : 0
  const maxDistance = (count-1)/2
  const minDistance = count%2 ? 0 : .5
  const fromCentre = maxDistance > minDistance ? (distance-minDistance)/(maxDistance-minDistance) : 0
  const rank = count < 2 ? 0 : order==='reverse' ? 1-position : order==='centre' ? fromCentre : order==='edges' ? 1-fromCentre : position
  const stagger = Math.min(budget*(options.stagger??.56),(count-1)*31)
  const t = clamp((at-start-rank*stagger)/(budget-stagger))
  if (t === 0) return null
  if (t === 1) return identity
  const remaining = 1-(options.easing==='spring' ? back(t) : silk(t))
  const direction = options.direction==='alternate' ? (index%2 ? 1 : -1) : options.direction==='edge' ? Math.sign(position-.5) || 1 : 1
  const arc = options.path==='arc' ? Math.sin(Math.PI*t)*-.28 : options.path==='wave' ? Math.sin(t*Math.PI*2+index*.8)*Math.sin(t*Math.PI)*.24 : 0
  return {...identity,opacity:smooth(clamp(t*2.7)),x:(options.x??0)*remaining*direction,
    y:(options.y??0)*remaining*direction+arc,sx:1+((options.sx??1)-1)*remaining,sy:1+((options.sy??1)-1)*remaining,
    rotation:(options.rotation??0)*remaining*direction,blur:(options.blur??0)*Math.max(0,remaining),
    reveal:options.reveal ? silk(t) : 1,smoothReveal:true}
}

// Use source milliseconds so browser playback and MP4 export share the same onset.
export function wordAnimationPose(effect, at, start, end, captionEnd, index = 0) {
  if (at < start) return null
  if (isLetterAnimation(effect)) return letterAnimationPose(effect,at,start,end,captionEnd,0,1)
  const travel = Math.min(310, Math.max(145, (end-start)*.86), Math.max(1,(captionEnd-start)*.72))
  if (at >= start+travel) return identity
  const t = clamp((at-start)/travel)
  const left = 1-silk(t)
  const opacity = smooth(clamp(t*2.3))
  const scale = value => ({sx:value,sy:value})
  switch (effect) {
    case 'cinematic-lift': return {...identity,...scale(1-left*.07),y:left*.65,opacity}
    case 'glide-in': return {...identity,x:-left*.92,opacity}
    case 'lens-focus': return {...identity,...scale(1+left*.08),blur:left*.3,opacity}
    case 'soft-spring': return {...identity,...scale(1 + .22*(back(t)-1)),y:left*.21,opacity}
    case 'ink-reveal': return {...identity,x:-left*.14,reveal:1-left,smoothReveal:true,opacity}
    case 'hinge': return {...identity,sx:1-left*.38,rotation:-left*14,y:left*.12,opacity}
    case 'scale-fade': return {...identity,...scale(1-left*.25),opacity}
    case 'cascade': return {...identity,x:left*.48*(index%2 ? 1 : -1),y:left*.52,opacity}
    case 'velvet-drop': return {...identity,y:-left*.68,sy:1+left*.15,sx:1-left*.08,opacity}
    case 'orbit-settle': return {...identity,x:left*.38,y:left*.32-Math.sin(t*Math.PI)*.19,rotation:left*22,opacity}
    case 'parallax-slide': return {...identity,x:left*.85,y:-left*.27,sx:1+left*.18,blur:left*.16,opacity}
    case 'shutter-rise': return {...identity,y:left*.23,sy:1-left*.52,reveal:1-left,smoothReveal:true,opacity}
    case 'elastic-focus': return {...identity,sx:1+(1-back(t))*.32,sy:1-(1-back(t))*.18,blur:left*.24,opacity}
    case 'pendulum': return {...identity,rotation:Math.cos(t*8)*left*28,x:left*.18,y:-left*.12,opacity}
    default: return identity
  }
}

export function transitionPose(kind, visibility, exit = false) {
  if (!kind || kind === 'none' || kind === 'default' || visibility >= 1) return identity
  const t = clamp(visibility)
  const k = smooth(t)
  const r = 1 - k
  const soft = silk(t)
  const rest = 1 - soft
  const alpha = Math.min(1, t * 3)
  const scaling = (s, opacity = alpha) => ({...identity,sx:s,sy:s,opacity})
  switch (kind) {
    case 'pop': return scaling(.35 + .65 * back(t))
    case 'spring': return scaling(1 - .62 * Math.cos(t * Math.PI * 3.2) * (1-t)**2)
    case 'slam': return {...scaling(1 + r * 1.15),y:r * (exit ? -.7 : -.54),blur:r*.14}
    case 'zoom': return scaling(.8 + .2 * k,k)
    case 'up': return {...identity,y:r * (exit ? -.75 : .75),opacity:k}
    case 'down': return {...identity,y:r * (exit ? .75 : -.75),opacity:k}
    case 'from-left': case 'to-left': return {...identity,x:-r * 1.7,opacity:k}
    case 'from-right': case 'to-right': return {...identity,x:r * 1.7,opacity:k}
    case 'bounce': return {...identity,y:(exit ? 1 : -1) * .95 * (1 - back(t)),opacity:alpha}
    case 'rotate': return {...identity,sx:.04 + .96 * Math.sin(t * Math.PI / 2),rotation:(exit ? 1 : -1)*r*16,opacity:alpha}
    case 'blur': return {...identity,blur:r*.44,opacity:k}
    case 'flicker': return {...identity,opacity:t > .86 ? 1 : t*(.28 + .72 * Math.abs(Math.cos(t*29)))}
    case 'type': return {...identity,reveal:t}
    case 'snap': return {...scaling(.88 + Math.floor(t*7)/7*.12),reveal:Math.min(1, Math.ceil(t*8)/8)}
    case 'draw': return {...identity,reveal:k,draw:r,opacity:alpha}
    case 'arc': return {...identity,opacity:k}
    case 'wave': return {...identity,opacity:k}
    case 'fade': return {...identity,opacity:k}
    case 'shrink': return scaling(.15 + .85 * k,k)
    case 'drop': return {...identity,y:r * .95,opacity:k}
    case 'spin': return {...scaling(.55 + .45*k,k),rotation:r * 175}
    case 'silk-rise': return {...scaling(1 - rest*.08,soft),y:rest*(exit ? -.82 : .82)}
    case 'soft-focus': return {...scaling(1 + rest*.06,soft),blur:rest*.32}
    case 'drift': return {...identity,x:rest*(exit ? .9 : -.9),y:rest*(exit ? -.38 : .38),rotation:rest*(exit ? 5 : -5),opacity:soft}
    case 'unfold': return {...identity,sx:1 - rest*.12,sy:1 - rest*.56,opacity:soft}
    case 'wipe': return {...identity,x:rest*(exit ? .22 : -.22),reveal:soft,smoothReveal:true}
    case 'push': return scaling(1 - rest*(exit ? -.17 : .17),soft)
    default: return identity
  }
}

export function cueMotion(prefs, frame, start, end, fps) {
  const entering = clamp((frame-start+.5)/transitionWindow(prefs.in,end-start,fps))
  const leaving = clamp((end-frame-.5)/transitionWindow(prefs.out,end-start,fps))
  if (entering < 1) return transitionPose(prefs.in,entering)
  return transitionPose(prefs.out,leaving,true)
}

export function transitionWindow(kind, length, unitsPerSecond) {
  return Math.max(1, Math.min(unitsPerSecond * (softTransitions.has(kind) ? .6 : .44), length * .46))
}
