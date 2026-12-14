import {pngPresetPose} from './png-motion-presets.mjs'
export const depthControls = [
  ['x','Horizontal offset',-100,100,0], ['y','Vertical offset',-100,100,0],
  ['z','Depth',-100,100,0], ['tiltX','Tilt X',-65,65,0], ['tiltY','Tilt Y',-65,65,0],
  ['rotation','Rotation',-180,180,0], ['zoom','Zoom',25,250,100], ['parallax','Parallax',0,100,0],
]
export const groupCameraModes = [['zoom-in','Zoom in'],['zoom-out','Zoom out'],['side-in','Slide in'],['side-up','Slide up']]

export const hasBehindOverlays = canvas => Boolean(canvas?.overlays?.some(item=>item.kind==='text' && item.behindPerson))

export function overlayTextAt(item, ms) {
  if (!item.countMs) return item.text
  const progress = Math.max(0,Math.min(1,(ms-item.start)/Math.max(1,Math.min(item.countMs,item.end-item.start)-34)))
  return item.text.replace(/[+-]?\d{1,9}(?!\d)/,value=>{
    const target=Number(value)
    const count=target===0?0:Math.sign(target)*(1+Math.floor((Math.abs(target)-1)*progress))
    return (value[0]==='+'?'+':'')+count
  })
}

// A shared parent transform projects the layers about the center of the output.
export function overlayPlacement(item, groups, ms, aspect) {
  const position=overlayPositionAt(item,ms)
  const preset=pngPresetPose(item,ms)
  item={...item,...position,x:position.x+preset.x,y:position.y+preset.y}
  const group=groups?.find(group=>group.id===item.groupId)
  const depth=group?.transform ?? item.depth
  const motionScale=(position.scale??100)/100*preset.scale, motionRotation=(position.rotation??0)+preset.rotation, opacity=(position.opacity??100)/100*preset.opacity
  if (!depth) return {x:item.x,y:item.y,sx:motionScale,sy:motionScale,rotation:motionRotation,shear:0,opacity}
  const {x=0,y=0,z=0,tiltX=0,tiltY=0,rotation=0,zoom=100,parallax=0}=depth
  const rad=Math.PI/180
  const t=Math.max(0,Math.min(1,(ms-item.start)/(group?.cameraMs??450)))
  const remaining=(1-t)**3
  const cameraZoom=group?.camera==='zoom-in'?1-.35*remaining:group?.camera==='zoom-out'?1+.6*remaining:1
  const cameraX=group?.camera==='side-in'?-22*remaining:0
  const cameraY=group?.camera==='side-up'?24*remaining:0
  const scale=zoom/100 * 250/(250-z)
  const sx=Math.cos(tiltY*rad)*scale,sy=Math.cos(tiltX*rad)*scale
  const shear=Math.sin(tiltY*rad)*Math.sin(tiltX*rad)*21
  const drift=Math.sin(ms/800)*parallax/100*(4+z*.023)
  const rx=group?(item.x-50)*aspect*sx:0, ry=group?(item.y-50)*sy:0
  const cos=Math.cos(rotation*rad),sin=Math.sin(rotation*rad)
  return {x:(group?50:item.x)+x+(rx*cos-ry*sin)/aspect+drift+cameraX,
    y:(group?50:item.y)+y+rx*sin+ry*cos+drift*.42+cameraY,sx:sx*cameraZoom*motionScale,sy:sy*cameraZoom*motionScale,rotation:rotation+motionRotation,shear,opacity}
}

export function overlayPositionAt(item,ms) {
  const points=item.motionPositions
  if(!points?.length)return {x:item.x,y:item.y}
  const nextIndex=points.findIndex(point=>point.ms>ms)
  if(nextIndex===0)return points[0]
  if(nextIndex<0)return points.at(-1)
  const before=points[nextIndex-1], after=points[nextIndex]
  const t=(ms-before.ms)/(after.ms-before.ms)
  const easing=item.motionEase??'ease-in-out'
  const eased=easing==='linear'?t:easing==='ease-in'?t*t:easing==='ease-out'?1-(1-t)**2:t*t*(3-2*t)
  const mix=(key,fallback)=> (before[key]??fallback)+((after[key]??fallback)-(before[key]??fallback))*eased
  return {x:mix('x',item.x),y:mix('y',item.y),scale:mix('scale',100),rotation:mix('rotation',0),opacity:mix('opacity',100)}
}
