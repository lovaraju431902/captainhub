// Three shared decoders keep visible previews moving without loading a video per card.
export const demoDuration = 3600
export const demoCaptionTime = elapsed => 240+elapsed%(demoDuration-480)
const width=288, height=512
const demos=new Map()
export const demoPoster=(id,subject=false)=>'/style-demos/reel-'+id+(subject?'-subject':'')+'.webp'
export function demoCaptionRows(preset) {
  return (preset.demoRows ?? []).map((row,index)=>({
    text:preset.sample?.split('\n')[index],behind:Boolean(row.behind),serif:/serif|bodoni|script/i.test(row.font.family),
    gradient:row.gradient,
    style:{top:(row.anchorY ?? 35+index*16)+'%',fontSize:Math.min(33,row.scale*11)+'cqw',
      ...(row.gradient ? {backgroundImage:`linear-gradient(${row.gradient.join(',')})`} : {color:row.color||'#fffdf5'}),
      ...(row.plate && {backgroundColor:row.plate,padding:'.07em .18em',borderRadius:'3px'})},
  })).filter(row=>row.text)
}

function createDemo(id){
  const video=document.createElement('video')
  video.muted=true
  video.loop=true
  video.playsInline=true
  video.preload='none'
  video.crossOrigin='anonymous'
  video.src='/style-demos/reel-'+id+'.mp4'
  const matte=document.createElement('canvas')
  matte.width=width
  matte.height=height
  const mask=matte.getContext('2d',{willReadFrequently:true})
  const cutout=document.createElement('canvas')
  cutout.width=width
  cutout.height=height
  const subject=cutout.getContext('2d')
  const demo={video,clients:new Set(),frame:undefined,last:-1}
  function draw(){
    if(!demo.clients.size)return
    const frame=Math.floor(video.currentTime*15)
    if(video.readyState>=2 && (frame!==demo.last || [...demo.clients].some(client=>!client.ready))){
      demo.last=frame
      const layers=[...demo.clients]
      if(layers.some(client=>client.front)){
        mask.drawImage(video,width,0,width,height,0,0,width,height)
        const pixels=mask.getImageData(0,0,width,height)
        for(let i=0;i<pixels.data.length;i+=4)pixels.data[i+3]=pixels.data[i]
        mask.putImageData(pixels,0,0)
        subject.globalCompositeOperation='copy'
        subject.drawImage(video,0,0,width,height,0,0,width,height)
        subject.globalCompositeOperation='destination-in'
        subject.drawImage(matte,0,0)
      }
      for(const client of layers){
        client.base?.drawImage(video,0,0,width,height,0,0,width,height)
        if(client.front){
          client.front.clearRect(0,0,width,height)
          client.front.drawImage(cutout,0,0)
        }
        if(!client.ready){client.ready=true;client.host.dataset.footageReady='true'}
      }
    }
    demo.frame=requestAnimationFrame(draw)
  }
  demo.start=()=>{
    if(demo.frame!==undefined)return
    void video.play().catch(()=>{})
    demo.frame=requestAnimationFrame(draw)
  }
  return demo
}

export function mountDemoFootage(host,id){
  let demo=demos.get(id)
  if(!demo){demo=createDemo(id);demos.set(id,demo)}
  const canvas=selector=>{
    const target=host.querySelector(selector)
    if(!target)return null
    target.width=width
    target.height=height
    return target.getContext('2d')
  }
  const client={host,base:canvas('[data-demo-base]'),front:canvas('[data-demo-subject]')}
  demo.clients.add(client)
  demo.start()
  return ()=>{
    delete host.dataset.footageReady
    demo.clients.delete(client)
    if(!demo.clients.size){
      cancelAnimationFrame(demo.frame)
      demo.frame=undefined
      demo.video.pause()
    }
  }
}
