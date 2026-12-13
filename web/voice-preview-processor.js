class VoicePreview extends AudioWorkletProcessor {
  constructor(){
    super()
    this.settings={}
    this.channel=[]
    this.port.onmessage=({data})=>{this.settings=data}
  }
  process(inputs,outputs){
    const s=this.settings
    const gate=10**(-(s.denoise?(s.reduction??12):Math.round(16*(s.strength?.clean??50)/100))/20)
    const mix=(name)=>(s.strength?.[name]??50)/100
    const delayed=s.echo||s.doubleTrack||s.vocalDouble
    const coefficient=f=>1-Math.exp(-2*Math.PI*f/sampleRate)
    const [lowStep,midStep,highStep,fast,slow]=[78,2100,5100,30,3].map(coefficient)
    for(const [index,out] of outputs[0].entries()){
      const input=inputs[0]?.[index]??inputs[0]?.[0]
      if(!input)continue
      if(!s.clean&&!s.denoise&&!s.dereverb&&!s.speech&&!s.deess&&!s.dehum&&!s.loudness&&!delayed&&!s.warmth&&!s.radio){out.set(input);continue}
      const state=this.channel[index]??={low:0,mid:0,high:0,env:0,ess:0,peak:0,gain:1,ring:new Float32Array(Math.ceil(sampleRate*.34)),cursor:0}
      for(let i=0;i<out.length;i++){
        let x=input[i]
        state.low+=(x-state.low)*lowStep
        if(s.clean||s.dehum)x-=state.low*Math.min(.98,(s.dehum ? .16+mix('dehum') : .35+mix('clean')))
        state.mid+=(x-state.mid)*midStep
        state.high+=(x-state.high)*highStep
        const ess=x-state.high
        state.ess+=(Math.abs(ess)-state.ess)*fast
        state.env+=(Math.abs(x)-state.env)*(Math.abs(x)>state.env?fast:slow)
        state.peak+=(Math.abs(x)-state.peak)*slow
        let target=1
        if(s.clean||s.denoise)target*=gate+(1-gate)*Math.min(1,state.env/.021)
        if(s.dereverb)target*=1-.9*mix('dereverb')*(1-Math.min(1,state.env/.04))
        if(s.loudness)target*=1+mix('loudness')*(Math.min(2.6,Math.max(.8,.075/Math.max(.025,state.peak)))-1)
        if(s.speech)x+=.56*mix('speech')*(state.high-state.mid)
        if(s.warmth)x+=.5*mix('warmth')*state.low
        if(s.radio)x+=(state.mid-state.low*1.8-x)*mix('radio')
        if(s.deess)x-=ess*1.36*mix('deess')*Math.min(1,state.ess/.048)
        state.gain+=(target-state.gain)*slow
        let result=x*state.gain
        const tap=(seconds)=>state.ring[(state.cursor+state.ring.length-Math.round(seconds*sampleRate))%state.ring.length]
        if(s.echo)result+=mix('echo')*(.6*tap(.165)+.33*tap(.315))
        if(s.doubleTrack)result+=mix('doubleTrack')*.56*tap(.024)
        if(s.vocalDouble)result+=mix('vocalDouble')*(.44*tap(.043)+.20*tap(.057))
        state.ring[state.cursor]=x*state.gain
        state.cursor=(state.cursor+1)%state.ring.length
        out[i]=Math.max(-1,Math.min(1,result))
      }
    }
    return true
  }
}
registerProcessor('voice-preview',VoicePreview)
