export const videoBackdropModes = [
  ['card','Rounded video card'],
  ['split','Background above video'],
  ['subject','Behind the person'],
]
export const backdropAt = (clips, ms) => clips?.findLast(clip=>clip.kind==='video' && clip.backdropMode && ms>=clip.start && ms<clip.end)
export const usesVideoMatte = clips => Boolean(clips?.some(clip=>clip.kind==='video' && clip.backdropMode==='subject'))
export const backdropBox = mode => mode==='card' ? {x:.075,y:.075,width:.85,height:.85,radius:7} :
  {x:0,y:.42,width:1,height:.58,radius:0}
