import {reelTransitionFor} from '../shared/reel-transitions.mjs'
import {documentSchema} from '../shared/captions.mjs'

const choices = [
  ['data-cue','caption'], ['data-effect-clip','videoEffects'], ['data-overlay-clip','overlays'],
  ['data-sfx-clip','soundEffects'], ['data-bg-clip','backgrounds'], ['data-media-clip','timelineMedia'],
  ['data-thumbnail-clip','thumbnail'],
]
const targetSelector=choices.map(([attribute])=>'['+attribute+']').join(',')

export function setupTimelineClipboard({lane,copy,paste,project,track,time,locked,notice,commit,seek}) {
  let selection, clipboard
  const container=(doc,key)=>['overlays','backgrounds'].includes(key) ? (doc.canvas??={}) : doc
  const itemFor=(doc,key,id)=>key==='caption' ? track().cues.find(cue=>cue.id===id) :
    key==='thumbnail' ? doc.thumbnail : container(doc,key)[key]?.find(item=>item.id===id)
  function select(event){
    const target=event.target.closest(targetSelector)
    if(!target)return
    const [attribute,key]=choices.find(([attribute])=>target.hasAttribute(attribute))
    selection={key,id:target.getAttribute(attribute),word:target.matches('.timeline-word')?
      [...lane.querySelectorAll('.timeline-word')].filter(word=>word.getAttribute('data-cue')===target.getAttribute(attribute)).indexOf(target):-1,
      owner:project()}
  }
  function copyItem(){
    if(locked())return
    if(!selection || selection.owner!==project())return notice('Select a timeline item to copy.')
    const {key,id,word,owner}=selection
    const item=itemFor(owner.document,key,id)
    if(!item)return notice('Select a timeline item to copy.')
    const value=structuredClone(item)
    if(key==='caption' && word>=0){
      const token=value.words.filter(entry=>entry.text!=='\n')[word]
      if(token){value.start=token.start??value.start;value.end=token.end??value.end;value.words=[token]}
    }
    clipboard={key,value,owner}
    notice('Copied. Move the playhead and paste.')
  }
  function pasteItem(){
    if(locked())return
    if(!clipboard || clipboard.owner!==project())return notice('Copy an item from this project first.')
    const item=structuredClone(clipboard.value)
    let key=clipboard.key
    const start=Math.round(time())
    const {document:doc,hasMedia,durationMs}=project()
    if(hasMedia && start>=durationMs)return notice('Move the playhead inside the video to paste.')
    const id=crypto.randomUUID()
    if(key==='thumbnail'){
      key='overlays'
      Object.assign(item,{kind:'image',start:0,end:item.duration,x:50,y:50,size:100,in:'none',out:'none'})
      delete item.duration
    }
    const originalStart=item.start
    item.id=id
    if(key==='soundEffects')delete item.layoutEffectId
    item.start=start
    const fixed=key==='videoEffects'?reelTransitionFor(item.type)?.[3]:undefined
    if(fixed){
      if(hasMedia&&start+fixed>durationMs)return notice('Move the playhead earlier to fit the full transition.')
      item.end=start+fixed
    } else if(item.end!=null){
      item.end=Math.min(start+item.end-originalStart,hasMedia?durationMs:86_400_000)
      if(item.end<=start)return notice('There is no room to paste at this point.')
    }
    if(key==='caption'){
      item.words=item.words.map(word=>{
        if(!Number.isFinite(word.start)||!Number.isFinite(word.end))return word
        const startMs=word.start-originalStart+start,endMs=Math.min(item.end,word.end-originalStart+start)
        if(startMs<start || endMs<=startMs){delete word.start;delete word.end;return word}
        return {...word,start:startMs,end:endMs}
      })
    }
    const updated=structuredClone(doc)
    const dest=key==='caption'?updated.tracks.find(entry=>entry.id===track().id):container(updated,key)
    const field=key==='caption'?'cues':key
    dest[field]=[...(dest[field]??[]),item]
    const parsed=documentSchema.safeParse(updated)
    if(!parsed.success){
      const limit=parsed.error.issues[0]
      return notice(limit.code==='too_big'?'This track has reached its limit for '+key+'.':limit.message)
    }
    if(key==='caption')track().cues=dest[field]
    else container(doc,key)[key]=dest[field]
    selection={key,id,word:-1,owner:project()}
    commit()
    notice('Pasted at the playhead.')
  }
  for(const event of ['pointerdown','focusin'])lane.addEventListener(event,select)
  lane.addEventListener('click',event=>{
    if(event.target.matches('.timeline-lane'))seek(event)
  })
  copy.addEventListener('click',copyItem)
  paste.addEventListener('click',pasteItem)
  document.addEventListener('keydown',event=>{
    if((!event.ctrlKey&&!event.metaKey)||event.altKey||event.shiftKey||document.querySelector('dialog[open]')||
      event.target.closest('input,textarea,[contenteditable],select')||getSelection()?.toString())return
    const key=event.key.toLowerCase()
    if(key==='c' && selection?.owner===project()){event.preventDefault();copyItem()}
    if(key==='v' && clipboard?.owner===project()){event.preventDefault();pasteItem()}
  })
}
