export const backgroundEffects=[
  ['bg-soft-blur','Soft Background Blur'],
  ['bg-box-blur','Box Background Blur'],
  ['bg-motion-blur','Motion Background Blur'],
  ['bg-vintage','Old Cinematic Background'],
  ['bg-grain','Film Grain Background'],
  ['bg-rainbow','Rainbow Background'],
  ['bg-color','Color Background'],
]
const ids=new Set(backgroundEffects.map(([id])=>id))
export const isBackgroundEffect=clip=>ids.has(clip?.type)
export const isBackgroundBlur=clip=>isBackgroundEffect(clip)&&clip.type.endsWith('-blur')
export const activeBackgroundEffects=(clips,ms)=>(clips??[]).filter(clip=>isBackgroundEffect(clip)&&ms>=clip.start&&ms<clip.end)
export const backgroundBlurStrength=clip=>Math.round((clip.blurStrength??50)*.32)
