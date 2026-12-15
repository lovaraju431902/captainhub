import {reelTransitionFor} from './reel-transitions.mjs'
const entrances = {
  'video-boxed':'soft-tap','framed-card':'paper-tick','face-bubble':'bubble-pop','mobile-phone':'glass-click',
  'motivation-box':'warm-hit','cinema-window':'satin-sweep','polaroid':'silk-click','offset-editorial':'soft-glide',
  'upper-split':'airy-rise','lower-split':'micro-whoosh','floating-card':'velvet-pop','neon-frame':'subtle-spark',
  'soft-spotlight':'reverse-air','rounded-quote':'muted-pluck','portrait-collage':'mini-pop','torn-headline':'wood-tap',
  'velvet-portal':'low-thump','film-postcard':'tiny-chime','aurora-window':'crystal-ding',
}
const noSounds=[]
export const layoutEntranceSound=type=>(entrances[type]??reelTransitionFor(type)?.[4])

export function syncLayoutSounds(doc){
  const current=doc.soundEffects??noSounds
  const linked=current.filter(clip=>clip.layoutEffectId)
  const byLayout=new Map(linked.map(clip=>[clip.layoutEffectId,clip]))
  const next=[]
  let changed=false
  for(const effect of doc.videoEffects??[]){
    const sound=effect.entranceSound??layoutEntranceSound(effect.type)
    if(!sound||effect.layoutSoundOff)continue
    const previous=byLayout.get(effect.id)
    if(previous&&previous.start===effect.start&&previous.sound===sound)next.push(previous)
    else {
      changed=true
      next.push({id:effect.id,layoutEffectId:effect.id,sound,start:effect.start,volume:previous?.volume??24,muted:previous?.muted??false})
    }
  }
  if(changed||next.length!==linked.length)doc.soundEffects=[...current.filter(clip=>!clip.layoutEffectId),...next]
  return doc.soundEffects??noSounds
}
export function suppressLayoutSound(doc,sound){
  if(!sound?.layoutEffectId)return
  const effect=doc.videoEffects?.find(item=>item.id===sound.layoutEffectId)
  if(effect)effect.layoutSoundOff=true
}
