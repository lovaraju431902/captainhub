export function customChromaFilter(id, colors = []) {
  const stages = colors.slice(0,8).flatMap(({color,tolerance,softness}, index) => {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return []
    const cutoff = Math.max(.006, Math.min(.6, tolerance * .006))
    const outer = cutoff + Math.max(.008, Math.min(.36, softness * .0036))
    const scale = 1 / (outer ** 2 - cutoff ** 2)
    const offset = outer ** 2 * scale
    const tables = ['R','G','B'].map((channel,i) => {
      const center = parseInt(color.slice(1+i*2,3+i*2),16)/255
      const values = Array.from({length:65},(_,n)=>((n/64-center)**2).toFixed(5))
      return '<feFunc'+channel+' type="table" tableValues="'+values.join(' ')+'"/>'
    }).join('')
    return ['<feComponentTransfer in="SourceGraphic" result="distance'+index+'">'+tables+'</feComponentTransfer>'+
      '<feColorMatrix in="distance'+index+'" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 '+[-scale,-scale,-scale,0,offset].join(' ')+'" result="mask'+index+'"/>'+
      '<feComposite in="'+(index?'visible'+(index-1):'SourceGraphic')+'" in2="mask'+index+'" operator="out" result="visible'+index+'"/>']
  })
  return '<filter id="'+id+'" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">'+
    (stages.join('') || '<feOffset in="SourceGraphic" dx="0" dy="0"/>')+'</filter>'
}
