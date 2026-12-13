function waitForMedia(video,event,trigger){
  return new Promise((resolve,reject)=>{
    const cleanup=()=>{clearTimeout(timer);video.removeEventListener(event,success);video.removeEventListener('error',fail)}
    const success=()=>{cleanup();resolve()}
    const fail=()=>{cleanup();reject(new Error('Video sample unavailable.'))}
    const timer=setTimeout(fail,2200)
    video.addEventListener(event,success,{once:true})
    video.addEventListener('error',fail,{once:true})
    trigger()
  })
}
function keyColor({data,width,height}){
  let green=0,blue=0,count=0
  const uniform=new Map()
  for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4){
    if(x>width*.22&&x<width*.78&&y>height*.22&&y<height*.78)continue
    const at=(y*width+x)*4,r=data[at],g=data[at+1],b=data[at+2]
    const color=g>100&&g-r>65&&g-b>45?'green':b>100&&b-r>60&&b-g>40?'blue':null
    count++
    if(!color)continue
    if(color==='green')green++;else blue++
    const key=color+':'+Math.round(r/28)+':'+Math.round(g/28)+':'+Math.round(b/28)
    uniform.set(key,(uniform.get(key)??0)+1)
  }
  const color=green>blue?'green':'blue'
  if(Math.max(green,blue)<count*.7)return
  const stable=[...uniform].some(([key,value])=>key.startsWith(color)&&value>count*.32)
  return stable?color:undefined
}
export async function samplePromptVideo(source,includeFrames=true){
  if(!source)return {}
  const video=document.createElement('video')
  video.preload='auto';video.muted=true;video.playsInline=true
  try{
    await waitForMedia(video,'loadeddata',()=>{video.src=source})
    if(!video.videoWidth||!Number.isFinite(video.duration)||!video.duration)return {}
    const ratio=Math.min(1,360/Math.max(video.videoWidth,video.videoHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(video.videoWidth*ratio))
    canvas.height=Math.max(1,Math.round(video.videoHeight*ratio))
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const frames=[],colors=[]
    for(const point of [.12,.5,.86]){
      const time=video.duration*point
      if(Math.abs(video.currentTime-time)>.015)await waitForMedia(video,'seeked',()=>{video.currentTime=time})
      ctx.drawImage(video,0,0,canvas.width,canvas.height)
      colors.push(keyColor(ctx.getImageData(0,0,canvas.width,canvas.height)))
      if(includeFrames)frames.push({ms:Math.round(time*1000),image:canvas.toDataURL('image/jpeg',.58)})
    }
    return {frames,screen:['green','blue'].find(color=>colors.filter(key=>key===color).length>=2)}
  } catch {return {}}
  finally {video.removeAttribute('src');video.load()}
}
