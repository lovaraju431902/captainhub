import { z } from 'zod'
import { catalog } from './styles.mjs'
import { defaultTransition, entrances, exits, letterAnimations, wordAnimations } from './caption-transitions.mjs'
import { canvasBackgrounds } from './canvas-backgrounds.mjs'
import { layouts, videoEffects } from './video-effects.mjs'
import {assetById,builtinAssets,promptTimestamp,rankAssets} from './asset-catalog.mjs'

const templates = catalog.map(({id,label})=>[id,label])
const effects = [...layouts,...videoEffects]
const backgrounds = canvasBackgrounds.map(({id,name})=>[id,name])
const animationChoices = [...letterAnimations,...wordAnimations]
const channels = [['original','Original video'],['video','Video clips'],['music','Background music'],['effects','Sound effects'],['master','Final audio']]
const hex = z.string().regex(/^#[\da-f]{6}$/i)
const ids = choices => z.enum(choices.map(([id])=>id))
const percent = z.number().int().min(0).max(100)
export const promptPlanSchema = z.object({
  edits: z.array(z.discriminatedUnion('kind',[
    z.object({kind:z.literal('template'),id:ids(templates)}),
    z.object({kind:z.literal('animation'),id:ids(animationChoices)}),
    z.object({kind:z.literal('entrance'),id:ids(entrances)}),
    z.object({kind:z.literal('exit'),id:ids(exits)}),
    z.object({kind:z.literal('captionColor'),target:z.enum(['color','highlight','backdrop']),color:hex}),
    z.object({kind:z.literal('position'),y:z.number().min(5).max(95)}),
    z.object({kind:z.literal('effect'),id:ids(effects),seconds:z.number().min(.1).max(900),startMs:z.number().int().nonnegative().optional()}),
    z.object({kind:z.literal('asset'),id:z.string().regex(/^[a-z-]+\/[a-z0-9:-]+$/).max(100),startMs:z.number().int().nonnegative().optional(),
      seconds:z.number().min(.1).max(900).optional(),effects:z.array(ids(effects)).max(4).optional()}),
    z.object({kind:z.literal('background'),id:ids(backgrounds),seconds:z.number().min(.1).max(120)}),
    z.object({kind:z.literal('volume'),channel:ids(channels),volume:percent}),
    z.object({kind:z.literal('mute'),channel:ids(channels),muted:z.boolean()}),
    z.object({kind:z.literal('generate')}),
  ])).max(10),
  unsupported:z.array(z.string().max(250)).max(10),
})
const normalize = value => value.toLowerCase().replace(/[^\da-z#%]+/g,' ').trim()
const match = (text, choices)=>choices.map(([id,label])=>[id,normalize(label)]).sort((a,b)=>b[1].length-a[1].length)
  .find(([,label])=>(' '+text+' ').includes(' '+label+' '))?.[0]
const label = (choices,id) => choices.find(([key])=>key===id)?.[1]??id
const colors = {white:'#ffffff',black:'#000000',red:'#ff4444',blue:'#477aff',green:'#25d181',gold:'#f6ca62',
  yellow:'#ffe36a',orange:'#ff883f',pink:'#ff65a6',purple:'#a579ff',cyan:'#5bddf2'}
function readEdit(raw){
  const text=normalize(raw)
  const kind=/\b(?:png|image|sticker|bomma)\b/.test(text)?'png':/\b(?:green screen|greenscreen)\b/.test(text)&&!/\b(?:remove|key)\b/.test(text)?'green-screen':
    /\b(?:music|bgm)\b/.test(text)&&!/%/.test(raw)&&!/\b(?:mute|unmute|volume)\b/.test(text)?'music':
    /\b(?:sound effect|sfx)\b/.test(text)?'sfx':/\b(?:video clip|b roll|broll)\b/.test(text)?'video':undefined
  if(kind){
    const item=rankAssets(builtinAssets,{q:raw,category:kind,requireMatch:true})[0]
    if(item)return {kind:'asset',id:item.id,startMs:promptTimestamp(raw)}
  }
  const seconds=Math.min(120,Math.max(.1,Number(/\b(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)\b/i.exec(raw)?.[1]??5)))
  const id=match(text,templates)
  if(/\b(?:cut|trim|split|delete|remove|shorten|pause|pauses|silence|export)\b/.test(text) && !/\b(?:lower split|upper split|split stack)\b/.test(text))return
  const channel=match(text,channels)??(/\b(?:original|voice|dialogue)\b/.test(text)?'original':
    /\bmusic\b/.test(text)?'music':/\b(?:master|audio)\b/.test(text)?'master':undefined)
  const volume=/\b(\d{1,3})\s*%/.exec(text)?.[1]
  if(channel&&volume!=null&&Number(volume)<=100)return {kind:'volume',channel,volume:Number(volume)}
  if(channel&&/\b(?:mute|unmute)\b/.test(text))return {kind:'mute',channel,muted:!text.includes('unmute')}
  if(/\b(?:generate|regenerate|transcribe|add)\b/.test(text)&&/\b(?:captions?|subtitles?)\b/.test(text)&&!id&&!/\b(?:color|highlight|transition|animation|effect|background)\b/.test(text))
    return {kind:'generate'}
  if(/\b(?:move|place|put|center|centre|align)\b/.test(text)&&/\bcaptions?\b/.test(text)){
    const y=/\b(?:top|upper)\b/.test(text)?22:/\b(?:bottom|lower)\b/.test(text)?76:/\b(?:center|centre|middle)\b/.test(text)?50:undefined
    if(y!=null)return {kind:'position',y}
  }
  const color=/#(?:[\da-f]{6})\b/i.exec(text)?.[0]??colors[match(text,Object.keys(colors).map(name=>[name,name]))]
  if(color&&/\b(?:captions?|text|highlights?|box)\b/.test(text)&&/\b(?:color|colour|make|set|change|use)\b/.test(text))
    return {kind:'captionColor',target:/\bhighlights?\b/.test(text)?'highlight':/\bbox\b/.test(text)?'backdrop':'color',color}
  if(/\b(?:background|backdrop)\b/.test(text)){
    const id=match(text,backgrounds)
    if(id)return {kind:'background',id,seconds}
  }
  if(/\b(?:exit|outro)\b/.test(text)){
    const id=match(text,exits)
    if(id)return {kind:'exit',id}
  }
  if(/\b(?:entrance|intro|transition)\b/.test(text)){
    const id=match(text,entrances)
    if(id)return {kind:'entrance',id}
  }
  const animation=match(text,animationChoices)
  if(animation||/\bword by word\b/.test(text))return {kind:'animation',id:animation??'cinematic-lift'}
  const effect=match(text,effects)
  if(effect&&(!id || /\b(?:effect|filter|flash|layout|grade)\b/.test(text) ||
    (!/\b(?:caption|template)\b/.test(text) && normalize(label(effects,effect)).length>normalize(label(templates,id)).length)))
    return {kind:'effect',id:effect,seconds}
  if(id)return {kind:'template',id}
}
export function planLocalPrompt(prompt){
  const parts=prompt.split(/\s*(?:;|\n|\band\b|\bthen\b)\s*/i).filter(part=>part.trim()).slice(0,10)
  const result={edits:[],unsupported:[]}
  for(const part of parts){
    const edit=readEdit(part)
    if(edit)result.edits.push(edit)
    else result.unsupported.push(part.trim().slice(0,250))
  }
  return promptPlanSchema.parse(result)
}

export function describePromptEdit(edit){
  if(edit.kind==='asset')return 'Add '+(assetById.get(edit.id)?.name??edit.id.split('/').at(-1).replaceAll('-',' '))+
    (edit.startMs!=null?' at '+(edit.startMs/1000).toFixed(2)+' s':' at the playhead')
  const name={template:templates,animation:animationChoices,entrance:entrances,exit:exits,effect:effects,background:backgrounds}[edit.kind]
  if(name){
    const action={template:'Caption template',animation:'Caption animation',entrance:'Caption entrance',exit:'Caption exit',effect:'Video effect',background:'Background'}[edit.kind]
    return action+' · '+label(name,edit.id)+(edit.seconds?' for '+edit.seconds+'s at the playhead':'')
  }
  if(edit.kind==='captionColor')return ({color:'Caption text',highlight:'Caption highlight',backdrop:'Caption box'})[edit.target]+' · '+edit.color
  if(edit.kind==='position')return 'Move captions to the '+(edit.y<34?'top':edit.y>66?'bottom':'center')
  if(edit.kind==='generate')return 'Open caption generation'
  if(edit.kind==='volume')return label(channels,edit.channel)+' volume · '+edit.volume+'%'
  return (edit.muted?'Mute ':'Unmute ')+label(channels,edit.channel).toLowerCase()
}

export function applyPromptEdits(document, trackId, time, duration, edits, chooseTemplate, materials=new Map()){
  const cues=document.tracks.find(track=>track.id===trackId).cues
  const result={applied:0,skipped:[],generate:false}
  for(const edit of edits){
    const start=Math.max(0,Math.min(Math.round(edit.startMs??time),duration-100))
    switch(edit.kind){
      case 'generate':result.generate=true;break
      case 'template':chooseTemplate(edit.id);break
      case 'animation': case 'entrance': case 'exit':
        if(!cues.length){result.skipped.push(describePromptEdit(edit));continue}
        for(const cue of cues){
          cue.transitions={...defaultTransition,...cue.transitions,...(edit.kind==='animation'?{word:true,wordEffect:edit.id}:
            {[edit.kind==='entrance'?'in':'out']:edit.id})}
        }
        break
      case 'captionColor': {
        const target=edit.target
        document.style={...document.style,[target]:edit.color,overrides:[...new Set([...(document.style.overrides??[]),target])]}
        for(const cue of cues)cue.appearance={...cue.appearance,[target]:edit.color}
        break
      }
      case 'position':
        if(!cues.length){result.skipped.push(describePromptEdit(edit));continue}
        for(const cue of cues)Object.assign(cue,{x:50,y:edit.y,positionOverride:true})
        break
      case 'effect': case 'background': {
        const effect=edit.kind==='effect'
        const entries=(effect?document.videoEffects:document.canvas?.backgrounds)??[]
        if(duration<100||!effect&&entries.length>=20){result.skipped.push(describePromptEdit(edit));continue}
        const clip={id:crypto.randomUUID(),start,end:Math.min(duration,start+Math.round(edit.seconds*1000)),[effect?'type':'background']:edit.id}
        if(effect){
          if(edit.id==='chroma-custom')clip.chromaColors=[{color:'#00ff00',tolerance:20,softness:18}]
          document.videoEffects=[...entries,clip]
        }
        else document.canvas={...document.canvas,backgrounds:[...entries,clip]}
        break
      }
      case 'asset': {
        const material=materials.get(edit.id)??assetById.get(edit.id)
        if(!material||duration<100){result.skipped.push(describePromptEdit(edit));continue}
        const sound=(id)=>{document.soundEffects=[...(document.soundEffects??[]),
          {id:crypto.randomUUID(),sound:id,start,volume:24}]}
        if(material.category==='sfx'&&material.engineId){sound(material.engineId);break}
        if(material.category==='background'&&material.image){
          const entries=document.canvas?.backgrounds??[]
          if(entries.length>=20||entries.reduce((sum,row)=>sum+(row.image?.data.length??0),material.image.data.length)>1_000_000){
            result.skipped.push(describePromptEdit(edit));continue
          }
          document.canvas={...document.canvas,backgrounds:[...entries,{id:crypto.randomUUID(),start,end:Math.min(duration,start+10000),image:material.image}]}
          break
        }
        if(material.category==='png'&&material.image){
          const overlays=document.canvas?.overlays??[]
          if(overlays.length>=24||overlays.reduce((size,o)=>size+(o.image?.data.length??0),material.image.data.length)>2_000_000){
            result.skipped.push(describePromptEdit(edit));continue
          }
          document.canvas={...document.canvas,overlays:[...overlays,{id:crypto.randomUUID(),kind:'image',image:material.image,
            start,end:Math.min(duration,start+Math.round((edit.seconds??2.5)*1000)),x:70,y:28,size:33,in:'silk-rise',out:'fade'}]}
          sound(material.sound??'soft-tap')
          break
        }
        if(material.clip&&(document.timelineMedia?.length??0)<24){
          const clip=material.clip, end=Math.min(duration,start+clip.durationMs,start+Math.round((edit.seconds??(clip.kind==='music'?900:3))*1000))
          if(end<=start){result.skipped.push(describePromptEdit(edit));continue}
          const effectIds=edit.effects??[]
          const green=material.category==='green-screen'
          document.timelineMedia=[...(document.timelineMedia??[]),{id:crypto.randomUUID(),assetId:clip.id,name:clip.name,kind:clip.kind,start,end,sourceStart:0,
            ...(clip.kind==='music'?{volume:material.category==='sfx'?44:16}:{x:50,y:50,width:100,height:100,scale:100,fit:'cover',volume:0,backing:'float',
              effects:[...new Set(green?['chroma-green',...effectIds.filter(id=>id!=='chroma-blue')]:effectIds)]})}]
          break
        }
        result.skipped.push(describePromptEdit(edit));continue
      }
      case 'volume': case 'mute':
        document.audioMix={...document.audioMix,[edit.channel]:{...document.audioMix?.[edit.channel],
          ...(edit.kind==='volume'?{volume:edit.volume}:{muted:edit.muted})}}
        break
    }
    if(edit.kind!=='generate')result.applied++
  }
  return result
}
