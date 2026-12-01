export const entrances = [
  ['default','Default'], ['none','None'], ['pop','Pop In'], ['spring','Hormozi Spring'], ['slam','Slam'],
  ['zoom','Appear + Zoom'], ['up','Slide Up Fade'], ['down','Slide Down Fade'], ['from-left','Slide From Left'],
  ['from-right','Slide From Right'], ['bounce','Bounce Drop'], ['rotate','Rotate 3D'], ['blur','Blur Reveal'],
  ['flicker','Flicker'], ['type','Typewriter'], ['snap','Character Snap'], ['draw','Draw Path'],
  ['arc','Simple Arc'], ['wave','Smooth Wave'],
]
export const exits = [
  ['none','None'], ['pop','Pop Out'], ['spring','Hormozi Spring Out'], ['slam','Slam Out'], ['up','Slide Up Fade Out'],
  ['down','Slide Down Fade Out'], ['to-left','Slide To Left'], ['to-right','Slide To Right'], ['bounce','Bounce Out'],
  ['rotate','Rotate 3D Out'], ['blur','Blur Out'], ['flicker','Flicker Out'], ['type','Typewriter Out'], ['snap','Snap Out'],
  ['fade','Fade Out'], ['shrink','Shrink Out'], ['drop','Drop Out'], ['spin','Spin Out'],
]
export const defaultTransition = { in:'default', out:'none', word:false }
export const hasMotion = transition => Boolean(transition && (transition.in !== 'default' || transition.out !== 'none' || transition.word))
export const identity = Object.freeze({opacity:1,x:0,y:0,sx:1,sy:1,rotation:0,blur:0,reveal:1,draw:0})
const clamp = v => Math.max(0,Math.min(1,v))
const smooth = t => t*t*(3-2*t)
const back = t => 1 + 2.5 * (t - 1)**3 + 1.5 * (t - 1)**2

export function transitionPose(kind, visibility, exit = false) {
  if (!kind || kind === 'none' || kind === 'default' || visibility >= 1) return identity
  const t = clamp(visibility)
  const k = smooth(t)
  const r = 1 - k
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
    default: return identity
  }
}

export function cueMotion(prefs, frame, start, end, fps) {
  const frames = Math.max(1,end-start)
  const window = Math.max(1,Math.min(fps * .44,frames * .46))
  const entering = clamp((frame-start+.5)/window)
  const leaving = clamp((end-frame-.5)/window)
  if (entering < 1) return transitionPose(prefs.in,entering)
  return transitionPose(prefs.out,leaving,true)
}
