export const videoBackdropModes = [
  ['', 'Float above video'],
  ['subject','Behind the person'],
  ['overlay','Transparent overlay'],
]
export const isSceneBackdrop = clip => clip.backdropMode==='card'||clip.backdropMode==='split'||clip.backdropMode==='subject'
export const backdropAt = (clips, ms) => clips?.findLast(clip=>clip.kind==='video' && isSceneBackdrop(clip) && ms>=clip.start && ms<clip.end)
// Behind-person clips share one background stack. Framed and split layouts remain exclusive.
export const replacesBackdrop = (lower, upper) => isSceneBackdrop(upper) &&
  (lower.backdropMode !== 'subject' || upper.backdropMode !== 'subject')
export const visibleBackdrop = (clip, clips, ms) => !isSceneBackdrop(clip) ||
  !clips.slice(clips.indexOf(clip) + 1).some(upper => replacesBackdrop(clip,upper) && ms >= upper.start && ms < upper.end)
export const usesVideoMatte = clips => Boolean(clips?.some(clip=>clip.kind==='video' && clip.backdropMode==='subject'))
export const backdropBox = mode => mode==='card' ? {x:.075,y:.075,width:.85,height:.85,radius:7} :
  {x:0,y:.42,width:1,height:.58,radius:0}
