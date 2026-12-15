export const reelTransitions=[
  ['reel-blue','Blue Flash','blue.mp4',600,'micro-whoosh'],
  ['reel-dark-blue','Dark Blue Flash','dark blue.mp4',600,'low-thump'],
  ['reel-green','Green Flash','green.mp4',600,'subtle-spark'],
  ['reel-light-blue','Light Blue Flash','light blue.mp4',600,'airy-rise'],
  ['reel-orange','Orange Flash','orange.mp4',600,'warm-hit'],
]
const transitionsById=new Map(reelTransitions.map(row=>[row[0],row]))
export const reelTransitionFor=id=>transitionsById.get(id)
export function activeReelTransition(clips,ms){
  const clip=clips.findLast(item=>reelTransitionFor(item.type)&&ms>=item.start&&ms<item.end)
  return clip?{clip,preset:reelTransitionFor(clip.type)}:null
}
