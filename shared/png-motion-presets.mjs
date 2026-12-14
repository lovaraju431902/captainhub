const wave=t=>Math.sin(Math.PI*2*t)
const bump=t=>Math.sin(Math.PI*t)
const enter=t=>(1-t)**3
const leave=t=>t**3

export const pngMotionPresets={
  'Smooth Move':['Movement',t=>[-18*enter(t),0]],
  'Fast Move':['Movement',t=>[-28*(1-t)**6,0]],
  'Slide Left':['Movement',t=>[24*enter(t),0]],
  'Slide Right':['Movement',t=>[-24*enter(t),0]],
  'Slide Up':['Movement',t=>[0,24*enter(t)]],
  'Slide Down':['Movement',t=>[0,-24*enter(t)]],
  'Diagonal Move':['Movement',t=>[-20*enter(t),16*enter(t)]],
  Drift:['Movement',t=>[10*bump(t),-5*bump(t)]],
  Float:['Movement',t=>[0,-8*bump(t)]],
  Orbit:['Movement',t=>[11*wave(t),7*(1-Math.cos(2*Math.PI*t))]],
  'Zoom In':['Zoom',t=>[0,0,-.55*enter(t)]],
  'Zoom Out':['Zoom',t=>[0,0,.55*enter(t)]],
  'Push Away':['Zoom',t=>[0,0,-.45*leave(t)]],
  'Pop In':['Dynamic',t=>[0,0,-.6*enter(t)+.22*bump(t)]],
  Bounce:['Dynamic',t=>[0,-16*Math.abs(Math.sin(3*Math.PI*t))*(1-t)]],
  Elastic:['Dynamic',t=>[15*Math.sin(6*Math.PI*t)*(1-t)**2,0]],
  'Spring Motion':['Dynamic',t=>[0,20*Math.sin(5*Math.PI*t)*(1-t)**2]],
  Overshoot:['Dynamic',t=>[-18*enter(t)+9*bump(t),0]],
  Shake:['Effects',t=>[6*Math.sin(12*Math.PI*t)*bump(t),0]],
  Swing:['Effects',t=>[0,0,0,22*wave(t)*(1-t)]],
  Rotate:['Effects',t=>[0,0,0,360*t]],
  'Fade In':['Effects',t=>[0,0,0,0,-enter(t)]],
}

export function pngPresetPose(item,ms){
  const preset=pngMotionPresets[item.motionPreset]
  if(!preset)return {x:0,y:0,scale:1,rotation:0,opacity:1}
  const duration=Math.min(item.motionDuration??900,item.end-item.start)
  const t=Math.max(0,Math.min(1,(ms-item.start)/Math.max(duration,1)))
  const amount=(item.motionIntensity??100)/100
  const [x=0,y=0,scale=0,rotation=0,opacity=0]=preset[1](t)
  return {x:x*amount,y:y*amount,scale:Math.max(.05,1+scale*amount),rotation:rotation*amount,opacity:Math.max(0,1+opacity*amount)}
}
