import {wordsFromText} from './captions.mjs'
import {catalog, compositionFor} from './styles.mjs'

const templates = new Map(catalog.map(({id,style})=>[id,style]))
export const isStyledOverlay = item => item.kind === 'text' && templates.has(item.template)

export function styledOverlaySections(overlays, video) {
  return (overlays ?? []).flatMap((item,index)=>{
    if (!isStyledOverlay(item)) return []
    const style = {...templates.get(item.template),size:item.size,overrides:['size']}
    const cue = {start:item.start,end:item.end,x:50,y:50,words:wordsFromText(item.text),
      transitions:{in:item.in,out:item.out,word:false}}
    return [{index,item,composition:compositionFor([cue],style,video)}]
  })
}
