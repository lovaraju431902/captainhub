class VoicePreview extends AudioWorkletProcessor {
  constructor(){
    super()
    this.settings={}
    this.channel=[]
    this.port.onmessage=({data})=>{this.settings=data}
  }
  process(inputs,outputs){
    const s=this.settings
    const gate=10**(-(s.reduction??12)/20)
    const coefficient=f=>1-Math.exp(-2*Math.PI*f/sampleRate)
    const [lowStep,midStep,highStep,fast,slow]=[78,2100,5100,30,3].map(coefficient)
    for(const [index,out] of outputs[0].entries()){
      const input=inputs[0]?.[index]??inputs[0]?.[0]
      if(!input)continue
      if(!s.clean&&!s.denoise&&!s.dereverb&&!s.speech&&!s.deess&&!s.dehum&&!s.loudness){out.set(input);continue}
      const state=this.channel[index]??={low:0,mid:0,high:0,env:0,ess:0,peak:0,gain:1}
      for(let i=0;i<out.length;i++){
        let x=input[i]
        state.low+=(x-state.low)*lowStep
        if(s.clean||s.dehum)x-=state.low*(s.dehum ? .93 : .74)
        state.mid+=(x-state.mid)*midStep
        state.high+=(x-state.high)*highStep
        const ess=x-state.high
        state.ess+=(Math.abs(ess)-state.ess)*fast
        state.env+=(Math.abs(x)-state.env)*(Math.abs(x)>state.env?fast:slow)
        state.peak+=(Math.abs(x)-state.peak)*slow
        let target=1
        if(s.clean||s.denoise)target*=gate+(1-gate)*Math.min(1,state.env/.021)
        if(s.dereverb)target*=.22+.78*Math.min(1,state.env/.037)
        if(s.loudness)target*=Math.min(2.6,Math.max(.8,.075/Math.max(.025,state.peak)))
        if(s.speech)x+=.28*(state.high-state.mid)
        if(s.deess)x-=ess*.68*Math.min(1,state.ess/.048)
        state.gain+=(target-state.gain)*slow
        out[i]=Math.max(-1,Math.min(1,x*state.gain))
      }
    }
    return true
  }
}
registerProcessor('voice-preview',VoicePreview)
