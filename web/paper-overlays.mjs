export const paperStyles = [
  ['scarlet','Scarlet Tear','#b41429','#e82e37','#fff5e5',11],
  ['ivory','Ivory Paper','#bfa77b','#f6ebcf','#fff9e9',5],
  ['ink','Charcoal Rip','#1d2029','#414653','#c9cdd2',17],
  ['indigo','Indigo Tear','#22216d','#4b59c6','#c6d4f8',9],
  ['pink','Pink Collage','#9c2955','#f176a4','#ffe0ec',21],
  ['lime','Lime Newsprint','#737719','#ccd749','#f5ffbc',23],
  ['kraft','Kraft Tape','#8a5b36','#c89a65','#ecd0ac',13],
  ['gold','Gold Foil','#986213','#ecc76b','#fff0ba',7],
  ['teal','Teal Wash','#175360','#369d98','#d3f7ee',45],
  ['white','White Notebook','#d2d2cd','#f9f9f3','#fff',35],
]
const assets = new Map()

export function paperAsset(id) {
  if (assets.has(id)) return assets.get(id)
  const style=paperStyles.find(([key])=>key===id)
  if (!style) return
  const [,name,shadow,face,fiber,seed]=style
  const canvas=document.createElement('canvas')
  canvas.width=640
  canvas.height=154
  const ctx=canvas.getContext('2d')
  let rng=seed
  const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
  const edge=()=>Array.from({length:59},(_,i)=>[i*640/58,random()*10+Math.sin(i*.45)*5])
  const top=edge(), bottom=edge().reverse()
  function strip(inset) {
    ctx.beginPath()
    for (const [x,y] of top) ctx.lineTo(x,14+y+inset)
    for (const [x,y] of bottom) ctx.lineTo(x,137-y-inset)
    ctx.closePath()
  }
  strip(0)
  ctx.fillStyle=fiber
  ctx.fill()
  strip(4)
  const gradient=ctx.createLinearGradient(0,0,620,110)
  gradient.addColorStop(0,shadow)
  gradient.addColorStop(.53,face)
  gradient.addColorStop(1,shadow)
  ctx.fillStyle=gradient
  ctx.fill()
  ctx.clip()
  for (let i=0;i<2400;i++) {
    const x=random()*640,y=random()*154
    ctx.fillStyle=i%3===0?'#32211c':'#fff8dc'
    ctx.globalAlpha=.04+random()*.26
    ctx.fillRect(x,y,random()*2.4+.3,random()*1.5+.3)
  }
  const rows=id==='white'?7:id==='lime'?5:0
  ctx.strokeStyle='#423b52'
  ctx.globalAlpha=.16
  for(let i=0;i<rows;i++) {
    const y=32+i*14
    ctx.beginPath()
    ctx.moveTo(0,y)
    ctx.lineTo(640,y)
    ctx.stroke()
  }
  const visible=document.createElement('canvas')
  visible.width=640
  visible.height=140
  visible.getContext('2d').drawImage(canvas,0,7,640,140,0,0,640,140)
  const thumb=document.createElement('canvas')
  thumb.width=128
  thumb.height=28
  thumb.getContext('2d').drawImage(visible,0,0,128,28)
  const asset={name,data:visible.toDataURL('image/png'),width:visible.width,height:visible.height}
  const result={asset,thumbnail:thumb.toDataURL('image/png')}
  assets.set(id,result)
  return result
}
