import {hasVoiceEffects} from '../shared/voice-effects.mjs'
import voiceProcessorUrl from './voice-preview-processor.js?url&no-inline'

export function voicePreview(video, notice) {
  const empty={}
  let context, node, pending, current=empty
  async function start(){
    context??=new AudioContext()
    await context.resume()
    if(!pending)pending=context.audioWorklet.addModule(voiceProcessorUrl).then(()=>{
      node=new AudioWorkletNode(context,'voice-preview')
      context.createMediaElementSource(video).connect(node).connect(context.destination)
      node.port.postMessage(current)
    }).catch(error=>{pending=undefined;throw error})
    await pending
  }
  return (settings,enabled=false)=>{
    const next=settings??empty
    if(current!==next){current=next;node?.port.postMessage(current)}
    if(enabled && hasVoiceEffects(settings) && (!node || context.state!=='running')){
      void start().catch(()=>notice('Live audio effects are unavailable in this browser. They will still apply in export.'))
    }
  }
}
