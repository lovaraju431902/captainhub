export function removeEdgeBackground({data,width,height}) {
  const corners=[0,width-1,(height-1)*width,height*width-1].map(index=>data.subarray(index*4,index*4+4))
  const distance=(index,color)=>Math.hypot(data[index*4]-color[0],data[index*4+1]-color[1],data[index*4+2]-color[2])
  const candidates=corners.filter(color=>color[3]>240)
  const background=candidates.find(color=>candidates.filter(other=>Math.hypot(color[0]-other[0],color[1]-other[1],color[2]-other[2])<26).length>=3)
  if(!background)return false
  const seen=new Uint8Array(width*height)
  const queue=new Uint32Array(width*height)
  let head=0,tail=0,removed=0
  const visit=index=>{
    if(seen[index])return
    seen[index]=1
    if(data[index*4+3]===0 || distance(index,background)<62)queue[tail++]=index
  }
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x)}
  for(let y=1;y<height-1;y++){visit(y*width);visit(y*width+width-1)}
  while(head<tail){
    const index=queue[head++]
    const d=distance(index,background)
    const alpha=data[index*4+3], next=Math.round(alpha*Math.max(0,Math.min(1,(d-27)/35)))
    data[index*4+3]=next
    if(next<alpha)removed++
    const x=index%width
    if(x>0)visit(index-1)
    if(x+1<width)visit(index+1)
    if(index>=width)visit(index-width)
    if(index+width<width*height)visit(index+width)
  }
  if(removed>=width*height*.98)throw new Error('Almost the entire image matches the background color. Try a PNG with a clearer subject.')
  return removed>0
}
