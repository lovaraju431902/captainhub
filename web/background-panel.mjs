import { backgroundAt, backgroundArtwork, canvasArtwork, canvasBackgrounds } from '../shared/canvas-backgrounds.mjs'
import { localImage } from './local-media.mjs'
import { clipSlot } from './timeline-clips.mjs'
import { hasBehindOverlays } from '../shared/overlay-motion.mjs'
import { isStyledOverlay } from '../shared/styled-overlays.mjs'

export function setupBackgroundPanel({panel,frame,lane,project,duration,seek,time,change,repaint,locked,notice,escape,open,isOpen}) {
  const artwork=frame.querySelector('#canvas-artwork')
  const labels=new Map(canvasBackgrounds.map(item=>[item.id,item.name]))
  const empty={}
  let cache, selectedId, drag, category='Animated', placement='frame'
  const controls=()=>project().document.canvas ?? empty
  const clips=()=>controls().backgrounds ?? []
  const selected=()=>clips().find(clip=>clip.id===selectedId)
  const name=clip=>clip.image?.name ?? labels.get(clip.background)
  const bound=(value,min,max)=>Math.min(max,Math.max(min,Math.round(value)))
  function paint(ms) {
    const canvas=controls(), style=project().document.style
    const active=backgroundAt(canvas,ms)
    const overlay=backgroundAt(canvas,ms,true)
    const stamp=canvas.overlays?.length ? ms : (active.id?.startsWith('animated-')||overlay.id?.startsWith('animated-')) ? Math.floor(ms/40)*40 : 0
    const aspect=project().width/project().height||9/16
    const key=[canvas,stamp,active.id,active.image,active.color,overlay.id,overlay.image,overlay.color,overlay.opacity,aspect,style.uploadedFont,style.uploadedFonts]
    if (cache?.every((value,index)=>value===key[index])) return
    cache=key
    frame.classList.toggle('has-canvas-background',Boolean(active.id||active.image))
    const below=document.getElementById('below-video-artwork')
    const layers=canvas.overlays??[]
    const belowMarkup=canvasArtwork({overlays:layers.map(item=>item.belowVideo?item:{...item,end:0}),overlayGroups:canvas.overlayGroups},'below-video',ms,aspect,style)
    below.hidden=!belowMarkup
    if(below.innerHTML!==belowMarkup)below.innerHTML=belowMarkup
    const front={...canvas,overlays:layers.map(item=>item.belowVideo?{...item,end:0}:item)}
    artwork.innerHTML=canvasArtwork((front.overlays?.some(isStyledOverlay)||hasBehindOverlays(front)) ? {...front,overlays:undefined} : front,'preview-canvas',ms,aspect,style)
    artwork.toggleAttribute('hidden',!artwork.childElementCount)
  }
  function renderLane() {
    const rows=[], total=duration()
    lane.innerHTML=[...clips()].sort((a,b)=>a.start-b.start).map(clip=>{
      let row=rows.findIndex(end=>end<=clip.start)
      if(row<0)row=rows.length
      rows[row]=clip.end
      const label=escape(name(clip))
      return clipSlot('top:'+(5+25*row)+'px;left:'+clip.start*100/total+'%;width:'+(clip.end-clip.start)*100/total+'%',
        '<button type="button" class="timeline-cue background-clip '+(clip.id===selectedId?'selected':'')+'" data-bg-clip="'+clip.id+'">'+label+
        '<span class="effect-handle start" data-bg-edge="start"></span><span class="effect-handle end" data-bg-edge="end"></span></button>',
        'data-bg-remove="'+clip.id+'"','Delete background')
    }).join('')
    lane.closest('.timeline').style.setProperty('--background-lane-height',Math.max(34,9+25*rows.length)+'px')
  }
  function render() {
    const clip=selected(), canvas=controls()
    panel.innerHTML='<section class="canvas-tools"><label class="button secondary timed-upload">Upload background<input type="file" data-bg-upload accept="image/png,image/jpeg,image/webp"></label>'+
      '<label>Place artwork<select data-bg-placement><option value="frame"'+((clip?.placement??placement)==='frame'?' selected':'')+'>Around video</option><option value="overlay"'+((clip?.placement??placement)==='overlay'?' selected':'')+'>Over video</option></select></label>'+
      '<button type="button" class="button secondary" data-bg-preset="static-solid-color">Add solid color</button>'+
      (clip?.placement==='overlay'?'<label>Overlay opacity<input type="range" min="0" max="100" data-bg-opacity value="'+(clip.opacity??45)+'"></label>':'')+
      '<p>Resize an artwork clip by dragging its timeline edges.</p>'+
      (clip?'<div class="timed-pair"><label>Start (seconds)<input type="number" min="0" step=".01" data-bg-field="start" value="'+clip.start/1000+'"></label>'+
        '<label>End (seconds)<input type="number" min="0" step=".01" data-bg-field="end" value="'+clip.end/1000+'"></label></div>':'')+
      (canvas.background||canvas.backgroundImage?'<button type="button" class="button secondary" data-clear-legacy-bg>Clear full-video background</button>':'')+
      '<div class="canvas-category">'+['Animated','Textures','Static'].map(group=>'<button type="button" class="button secondary" data-bg-category="'+group+'" aria-pressed="'+(category===group)+'">'+group+'</button>').join('')+'</div>'+
      '<div class="canvas-grid">'+canvasBackgrounds.filter(item=>item.group===category).map(item=>'<button class="canvas-card" type="button" data-bg-preset="'+item.id+'"><span class="canvas-thumbnail">'+
        '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+backgroundArtwork(item.id,'card-'+item.id,1000,clip?.color)+'</svg></span><span>'+item.name+'</span></button>').join('')+'</div>'+
      (clip?.background==='static-solid-color'?'<label>Solid color <input type="color" data-bg-color value="'+(clip.color||'#111826')+'"></label>':'')+'</section>'
  }
  function write(items,commit=true) {
    project().document.canvas={...controls(),backgrounds:items}
    if(commit)change()
    renderLane()
    repaint()
    if(commit&&isOpen())render()
  }
  function add(properties) {
    const max=project().durationMs
    if(!project().hasMedia||!max) return notice('Upload a video to add a timed background.')
    if(clips().length>=20 || clips().reduce((size,clip)=>size+(clip.image?.data.length??0),properties.image?.data.length??0)>1_000_000) return notice('This project reached its background clip or image limit.')
    const start=bound(time(),0,Math.max(0,max-250))
    const clip={id:crypto.randomUUID(),start,end:Math.min(max,start+3000),placement,...properties}
    selectedId=clip.id
    write([...clips(),clip])
    seek(start)
  }
  panel.addEventListener('click',event=>{
    if(locked())return
    const target=event.target.closest('[data-bg-category],[data-bg-preset],[data-clear-legacy-bg]')
    if(!target)return
    if(target.dataset.bgCategory){category=target.dataset.bgCategory;render()}
    else if(target.dataset.bgPreset)add({background:target.dataset.bgPreset})
    else{project().document.canvas={...controls(),background:undefined,backgroundImage:undefined};write(clips())}
  })
  panel.addEventListener('input',event=>{
    const clip=selected(),target=event.target
    if(locked()||!clip||!target.matches('[data-bg-opacity],[data-bg-color]'))return
    if(target.matches('[data-bg-opacity]'))clip.opacity=target.valueAsNumber
    else clip.color=target.value
    repaint()
  })
  panel.addEventListener('change',async event=>{
    if(locked())return
    const target=event.target, clip=selected()
    if(target.matches('[data-bg-placement]')){
      placement=target.value
      if(clip){clip.placement=placement;write([...clips()])}
      return
    }
    if(clip&&target.matches('[data-bg-opacity]')){clip.opacity=target.valueAsNumber;write([...clips()]);return}
    if(target.matches('[data-bg-upload]')&&target.files[0]){
      const owner=project()
      try{const image=await localImage(target.files[0]);if(owner===project()&&!locked())add({image})}
      catch(error){notice(error.message)}
    }else if(clip&&target.matches('[data-bg-color]')){clip.color=target.value;write([...clips()])}
    else if(clip&&target.dataset.bgField&&Number.isFinite(target.valueAsNumber)){
      const ms=target.valueAsNumber*1000
      if(target.dataset.bgField==='start')clip.start=bound(ms,0,clip.end-1)
      else clip.end=bound(ms,clip.start+1,project().durationMs)
      write([...clips()])
      seek(clip.start)
    }
  })
  lane.addEventListener('pointerdown',event=>{
    const node=event.target.closest('[data-bg-clip]')
    if(!node||locked()||event.button!==0)return
    const clip=clips().find(item=>item.id===node.dataset.bgClip)
    drag={owner:project(),pointer:event.pointerId,clip,start:clip.start,end:clip.end,x:event.clientX,edge:event.target.dataset.bgEdge,scale:duration()/lane.clientWidth}
    lane.setPointerCapture(event.pointerId)
  })
  lane.addEventListener('pointermove',event=>{
    if(drag?.pointer!==event.pointerId||drag.owner!==project()||locked())return
    const dx=event.clientX-drag.x
    if(!drag.moved&&Math.abs(dx)<3)return
    drag.moved=true
    const {clip,start,end,edge}=drag, delta=dx*drag.scale, max=project().durationMs
    if(edge==='start')clip.start=bound(start+delta,0,end-1)
    else if(edge==='end')clip.end=bound(end+delta,start+1,max)
    else{clip.start=bound(start+delta,0,max-(end-start));clip.end=clip.start+end-start}
    write([...clips()],false)
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']) lane.addEventListener(type,event=>{
    if(drag?.pointer!==event.pointerId)return
    const done=drag;drag=undefined
    if(done.owner!==project())return
    if(type!=='pointerup'||locked()){Object.assign(done.clip,{start:done.start,end:done.end});write([...clips()],false);return}
    selectedId=done.clip.id
    if(done.moved)write([...clips()])
    seek(done.clip.start);open();renderLane()
  })
  lane.addEventListener('click',event=>{
    if(locked())return
    const remove=event.target.closest('[data-bg-remove]')
    if(remove){if(selectedId===remove.dataset.bgRemove)selectedId=undefined;write(clips().filter(clip=>clip.id!==remove.dataset.bgRemove));return}
    const button=event.target.closest('[data-bg-clip]')
    if(button&&event.detail===0){selectedId=button.dataset.bgClip;seek(selected().start);open();renderLane()}
  })
  return {render,renderLane,paint,invalidate:()=>{cache=undefined}}
}
