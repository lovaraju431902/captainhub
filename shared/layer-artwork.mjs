export const shapeOptions = [
  ['circle','Circle'],['triangle','Triangle'],['rectangle','Rectangle'],
  ['square','Square'],['diamond','Diamond'],['hexagon','Hexagon'],
]
export const featherEdges = [['top','Top','to bottom'],['bottom','Bottom','to top'],['left','Left','to right'],['right','Right','to left']]

export function featherGradients(settings) {
  if (!settings?.distance || !settings.intensity) return []
  return featherEdges.filter(([key])=>settings[key]).map(([key,,direction])=>({key,direction}))
}

export function featherControls(settings = {}, attribute) {
  const {color='#000000',distance=20,intensity=0}=settings
  return '<details class="layer-feather"'+(intensity?' open':'')+'><summary>Edge feather</summary><div class="layer-feather-edges">'+
    featherEdges.map(([key,label])=>'<label><input type="checkbox" '+attribute+'="'+key+'"'+(settings[key]?' checked':'')+'>'+label+'</label>').join('')+
    '</div><label>Feather color <input type="color" '+attribute+'="color" value="'+color+'"></label>'+
    '<label>Intensity <input type="range" min="0" max="100" '+attribute+'="intensity" value="'+intensity+'"></label>'+
    '<label>Distance <input type="range" min="0" max="50" '+attribute+'="distance" value="'+distance+'"></label></details>'
}

export function shapeArtwork(shape,w,h,color) {
  if(shape==='circle') return '<ellipse rx="'+w/2+'" ry="'+h/2+'" fill="'+color+'"/>'
  if(shape==='rectangle'||shape==='square') return '<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>'
  const points=shape==='triangle'?[[0,-.5],[.5,.5],[-.5,.5]]:
    shape==='diamond'?[[0,-.5],[.5,0],[0,.5],[-.5,0]]:[[-.25,-.5],[.25,-.5],[.5,0],[.25,.5],[-.25,.5],[-.5,0]]
  return '<polygon points="'+points.map(([x,y])=>x*w+','+y*h).join(' ')+'" fill="'+color+'"/>'
}
