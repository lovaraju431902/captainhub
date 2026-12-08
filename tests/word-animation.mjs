import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,mkdtemp} from 'node:fs/promises'
import path from 'node:path'
import {defaultStyle,documentSchema,makeCue} from '../shared/captions.mjs'
import {graphemeSlices,identity,letterAnimationPose,letterAnimations,wordAnimationPose,wordAnimations} from '../shared/caption-transitions.mjs'
// Pixel samples below target frames on a 30 FPS caption layer.
process.env.RENDER_OVERLAY_FPS='30'
const {burn} = await import('../server/media.mjs')

for (const [effect] of wordAnimations) {
  assert.equal(wordAnimationPose(effect,799,800,990,1600),null)
  assert.equal(wordAnimationPose(effect,800,800,990,1600).opacity,0)
  assert.equal(wordAnimationPose(effect,1120,800,990,1600),identity)
  assert.equal(wordAnimationPose(effect,1490,800,990,1600),identity)
}
const poses = wordAnimations.map(([effect]) => JSON.stringify(wordAnimationPose(effect,880,800,1000,1500)))
assert.equal(new Set(poses).size,wordAnimations.length)
assert.equal(wordAnimations.length,14)
assert.equal(letterAnimations.length,54)
assert.equal(graphemeSlices('క్ష👩🏽‍💻é').length,3)
const letterPoses = letterAnimations.map(([effect]) => {
  const poseAt = (time,index) => letterAnimationPose(effect,time,800,1100,1500,index,5)
  assert.equal(poseAt(799,0),null)
  assert.equal(poseAt(1190,4),identity)
  return JSON.stringify([0,1,2,3,4].map(index => poseAt(970,index)))
})
assert.equal(new Set(letterPoses).size,letterAnimations.length)
assert.ok(letterAnimationPose('letter-feather',850,800,1100,1500,0,5)?.opacity)
assert.equal(letterAnimationPose('letter-feather',850,800,1100,1500,4,5),null)

await mkdir('.studio',{recursive:true})
const folder=await mkdtemp(path.resolve('.studio','word-animation-'))
const src=path.join(folder,'source.mp4'),output=path.join(folder,'animated.mp4')
const ffmpeg=args=>execFileSync('ffmpeg',['-v','error','-y',...args])
ffmpeg(['-f','lavfi','-i','color=navy:s=144x256:r=30:d=3.5','-c:v','libx264',src])
const cue=makeCue('ONE TWO THREE',100,2000)
const starts=[250,800,1350]
cue.words.forEach((word,i)=>Object.assign(word,{start:starts[i],end:starts[i]+290}))
cue.transitions={in:'none',out:'none',word:false,wordEffect:'letter-feather'}
const later=makeCue('BACK AGAIN',2650,3200)
later.transitions={...cue.transitions,wordEffect:'letter-rack-focus'}
const document=documentSchema.parse({style:{...defaultStyle,color:'#ffffff'},tracks:[{id:'source',label:'Source',cues:[cue,later]}]})
const stages=[]
await burn(src,output,folder,{width:144,height:256,durationMs:3500,fps:30},document.style,document.tracks[0].cues,
  undefined,(stage,fraction)=>stages.push([stage,fraction]),'720p')
assert.ok(stages.some(([name])=>name==='captions'))
function visibleWordsAt(time){
  const img=ffmpeg(['-ss',String(time),'-i',output,'-frames:v','1','-vf','scale=144:256','-threads','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'])
  let white=0
  for(let i=0;i<img.length;i+=3)if(img[i]>185&&img[i+1]>185&&img[i+2]>185)white++
  return white
}
const counts=[.18,.63,1.15,1.77].map(visibleWordsAt)
assert.equal(counts[0],0,counts)
assert.ok(counts[1]>20&&counts[2]>counts[1]+20&&counts[3]>counts[2]+20,counts)
const partial=[.30,.33].map(visibleWordsAt)
assert.ok(partial[0]>0 && partial[1]>partial[0]+20 && partial[1]<counts[1]*.85,[partial,counts])
assert.equal(visibleWordsAt(2.35),0,'the skipped gap stays transparent')
assert.ok(visibleWordsAt(3)>20,'later captions stay aligned after the skipped gap')
assert.equal(visibleWordsAt(3.36),0,'the overlay clears after the final caption')
console.log('Verified 68 motion curves and staggered letter reveals at spoken timestamps in the full-style MP4.',{partial,counts})
