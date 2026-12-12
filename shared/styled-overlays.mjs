import {wordsFromText} from './captions.mjs'
import {catalog, compositionFor} from './styles.mjs'
import {overlayTextAt} from './overlay-motion.mjs'

const templates = new Map(catalog.map(({id,style})=>[id,style]))
export const isStyledOverlay = item => item.kind === 'text' && templates.has(item.template)

export function styledOverlaySections(overlays, video, fonts, ms) {
  return (overlays ?? []).flatMap((item,index)=>{
    if (!isStyledOverlay(item)) return []
    const style = {...templates.get(item.template),size:item.size,overrides:['size'],...fonts}
    for(const [key,value] of [['color',item.templateColor],['highlight',item.templateAccent]]) {
      if(value){style[key]=value;style.overrides.push(key)}
    }
    if(item.font==='uploaded'){style.useUploadedFont=true;style.uploadedFontId=item.fontId}
    else if(item.font){style.font=item.font;style.overrides.push('font')}
    const cue = {start:item.start,end:item.end,x:50,y:50,words:wordsFromText(ms===undefined?item.text:overlayTextAt(item,ms)),
      transitions:{in:item.in,out:item.out,word:false}}
    const composition=compositionFor([cue],style,video)
    const reference=composition.style.reference
    if(reference) reference.rows=reference.rows.map(({anchorY,behind,...row})=>row)
    return [{index,item,composition}]
  })
}
