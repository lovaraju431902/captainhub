import {customChromaFilter} from '../shared/chroma-key.mjs'

export function bindChroma(host,id) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('width','0')
  svg.setAttribute('height','0')
  svg.setAttribute('aria-hidden','true')
  svg.style.position='absolute'
  host.append(svg)
  let previous
  return (keys=[])=>{
    const signature=JSON.stringify(keys)
    if(signature===previous)return
    previous=signature
    svg.innerHTML=keys.length?customChromaFilter(id,keys):customChromaFilter(id)
  }
}

export function chromaControls(item) {
  const keys=item.chromaColors??[]
  return '<fieldset class="custom-chroma"><legend>Colors to remove</legend>'+
    keys.map((key,i)=>'<div class="custom-chroma-row"><label>Key '+(i+1)+' <input type="color" data-key-color="'+i+'" value="'+key.color+'"></label>'+
      '<button type="button" class="button secondary" data-remove-key="'+i+'" aria-label="Remove key '+(i+1)+'">×</button>'+
      ['tolerance','softness'].map((field)=>'<label>'+ (field==='tolerance'?'Tolerance':'Edge feather') +
        '<input type="range" min="'+(field==='tolerance'?1:0)+'" max="100" value="'+key[field]+'" data-key-range="'+field+'" data-key-index="'+i+'"></label>').join('')+'</div>').join('')+
    '<button class="button secondary" type="button" data-add-key '+(keys.length>=8?'disabled':'')+'>+ Add color</button></fieldset>'
}
export function editChroma(input,item) {
  const color=input.dataset.keyColor
  const field=input.dataset.keyRange
  const key=item.chromaColors?.[color??input.dataset.keyIndex]
  if(!key||!(color!=null||field))return false
  if(color!=null)key.color=input.value
  else key[field]=input.valueAsNumber
  return true
}
export function changeChromaCount(target,item) {
  const remove=target.closest('[data-remove-key]')
  if(remove){
    item.chromaColors.splice(Number(remove.dataset.removeKey),1)
    return true
  }
  if(!target.closest('[data-add-key]'))return false
  const keys=item.chromaColors??=[]
  if(keys.length<8)keys.push({color:keys.length?'#0000ff':'#00ff00',tolerance:20,softness:18})
  return true
}
