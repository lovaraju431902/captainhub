import {ordered} from './captions.mjs'
import {alignCaptionWords} from './caption-alignment.mjs'

const punctuation=/[.!?।！？…]["'”’)]*$/u
export function regroupCues(cues,duration,{words:count,chars,minimum,maximum}){
  const tokens=ordered(cues).flatMap(cue=>{
    if(cue.words.every(word=>word.end>word.start))return cue.words
    const timed=cue.words.filter(word=>word.end>word.start).map(word=>({text:word.text,startMs:word.start,endMs:word.end}))
    return alignCaptionWords(cue.words.map(word=>word.text),timed,cue.start,cue.end)
      .map((word,index)=>({...cue.words[index],start:word.startMs,end:word.endMs}))
  }).sort((a,b)=>a.start-b.start||a.end-b.end)
  const groups=[]
  let words=[],lineLength=0,lines=1
  for(const word of tokens){
    const length=Array.from(word.text).length
    const previous=words.at(-1)
    const gap=previous?word.start-previous.end:0
    const wrap=lineLength>0&&lineLength+1+length>chars
    if(previous&&(words.length>=(count||20)||gap>450||word.end-words[0].start>maximum||
      (!count&&punctuation.test(previous.text))||(wrap&&lines===2))){
      groups.push({words,lines})
      words=[];lineLength=0;lines=1
    }
    if(lineLength&&lineLength+1+length>chars){lines++;lineLength=0}
    lineLength+=(lineLength?1:0)+length
    words.push({...word})
  }
  if(words.length)groups.push({words,lines})
  return groups.flatMap(({words,lines},index)=>{
    const start=words[0].start,spokenEnd=Math.max(...words.map(word=>word.end))
    const next=groups[index+1]?.words[0].start??duration
    const end=Math.min(duration,Math.max(spokenEnd,Math.min(next,start+minimum)))
    return end>start?[{id:crypto.randomUUID(),start,end,x:50,y:50,words,appearance:{lines:Math.min(2,lines)}}]:[]
  })
}
