import { catalog, usesForeground } from '../shared/styles.mjs'
import { entrances, exits, wordAnimations } from '../shared/caption-transitions.mjs'
import { canvasBackgrounds } from '../shared/canvas-backgrounds.mjs'
import { defaultCaptionSound, randomCaptionClips } from '../shared/caption-sounds.mjs'
import { flashEffects, shortVideoEffects, layoutIds } from '../shared/video-effects.mjs'

export const mixOptions = [
  ['templates','Templates','Pick a new caption style'],
  ['transitions','Transitions','Animate captions and words'],
  ['background','Background','Add a timed backdrop'],
  ['clips','Video clips','Style an uploaded timeline clip'],
  ['effects','Effects','Add a timed video effect'],
  ['overlays','Overlays','Animate an existing text or PNG layer'],
  ['sounds','Sound effects','Place sounds at caption timings'],
  ['audio','Audio mixer','Set levels for voice and background audio'],
]
const pick = values=>values[Math.floor(Math.random()*values.length)]
const pickedEntrance = ()=>pick(entrances.slice(19))[0]
const pickedExit = ()=>pick(exits.slice(18))[0]
const gentleEffects = [...shortVideoEffects.filter(([id])=>['bottom-vignette','breathe','film-look','vibrant'].includes(id)),...flashEffects]

export function mixProject(document, track, time, duration, options, applyTemplate) {
  const skipped=[]
  const start=Math.max(0,Math.min(Math.round(time),duration-100))
  const cue=track.cues.find(cue=>cue.start<=time&&time<cue.end)||track.cues[0]
  for(const option of options){
    switch(option){
      case 'templates': {
        if(!cue){skipped.push(option);break}
        const styles=catalog.filter(item=>item.id!=='clean'&&item.id!==document.style.preset&&!usesForeground(item.style))
        applyTemplate(pick(styles).id)
        break
      }
      case 'transitions':
        if(!cue){skipped.push(option);break}
        cue.transitions={in:pickedEntrance(),out:pickedExit(),word:true,wordEffect:pick(wordAnimations)[0]}
        break
      case 'background': {
        const backgrounds=document.canvas?.backgrounds??[]
        if(duration<100||backgrounds.length>=20){skipped.push(option);break}
        document.canvas={...document.canvas,backgrounds:[...backgrounds,{id:crypto.randomUUID(),start,end:Math.min(duration,start+5000),background:pick(canvasBackgrounds).id}]}
        break
      }
      case 'clips': {
        const inserts=document.timelineMedia?.filter(clip=>clip.kind==='video')??[]
        if(!inserts.length){skipped.push(option);break}
        const clip=inserts.find(item=>item.start<=time&&time<item.end)??pick(inserts)
        clip.effects=[...clip.effects.filter(id=>layoutIds.has(id)),pick(gentleEffects)[0]]
        if(!clip.backdropMode||clip.backdropMode==='card')clip.radius=pick([5,8,12,16])
        break
      }
      case 'effects': {
        const effects=document.videoEffects??[]
        if(duration<100||effects.length>=80){skipped.push(option);break}
        document.videoEffects=[...effects,{id:crypto.randomUUID(),type:pick(gentleEffects)[0],start,end:Math.min(duration,start+1500)}]
        break
      }
      case 'overlays': {
        const overlays=document.canvas?.overlays??[]
        if(!overlays.length){skipped.push(option);break}
        const overlay=overlays.find(item=>item.start<=time&&time<item.end)??pick(overlays)
        overlay.in=pickedEntrance()
        overlay.out=pickedExit()
        break
      }
      case 'sounds':
        if(!cue||duration<100){skipped.push(option);break}
        document.soundEffects=randomCaptionClips(track.cues,duration,defaultCaptionSound,document.soundEffects??[])
        document.captionSound={...defaultCaptionSound,id:'none'}
        break
      case 'audio':
        document.audioMix={...document.audioMix}
        for(const [channel,volume] of [['original',pick([88,94,100])],['video',pick([38,48,56])],
          ['music',pick([17,22,27])],['effects',pick([22,30,36])]]){
          document.audioMix[channel]={...document.audioMix[channel],volume}
        }
        break
    }
  }
  return skipped
}
