import { localImage } from './local-media.mjs'
import { clipSlot } from './timeline-clips.mjs'

export function setupThumbnail({panel,lane,image,project,duration,seek,change,refresh,isOpen,open,locked,notice,escape}) {
  const clip=()=>project().document.thumbnail
  let drag
  const limit=value=>Math.max(250,Math.min(15000,Math.round(value)))
  function renderLane() {
    const item=clip()
    if (!item || !project().hasMedia) {lane.innerHTML='';return}
    const total=duration()
    lane.innerHTML=clipSlot('top:5px;left:'+100*project().durationMs/total+'%;width:'+100*item.duration/total+'%',
      '<button type="button" class="timeline-cue thumbnail-clip" data-thumbnail-clip title="Thumbnail · Drag the right edge to change its duration">Thumbnail<span class="effect-handle end" data-thumbnail-edge></span></button>',
      'data-thumbnail-remove','Delete thumbnail')
  }
  function renderPanel() {
    const item=clip()
    panel.innerHTML='<section class="thumbnail-panel"><label class="font-file-card thumbnail-picker"><span class="font-file-copy"><strong>'+
      (item?'Replace end image':'Upload an end image')+'</strong><small>PNG, JPG or WebP</small></span><span class="font-file-cta">Choose file</span><input type="file" aria-label="Upload thumbnail image" data-thumbnail-upload accept="image/png,image/jpeg,image/webp"></label>'+
      (item?'<img alt="End thumbnail" src="'+item.image.data+'"><strong class="thumbnail-name">'+escape(item.image.name)+'</strong><label class="thumbnail-duration">Duration (seconds) <input data-thumbnail-duration type="number" min=".25" max="15" step=".05" value="'+item.duration/1000+'"></label><button type="button" class="button secondary" data-thumbnail-remove>Remove thumbnail</button>':
      '<p>The image plays after your video. Drag its right edge in the timeline to change how long it stays on screen.</p>')+'</section>'
  }
  function paint(ms) {
    const item=clip()
    image.hidden=!(item && project().hasMedia && ms>=project().durationMs)
    if (item && image.getAttribute('src')!==item.image.data) image.src=item.image.data
    else if (!item) image.removeAttribute('src')
  }
  function commit(show=false) {
    change()
    if (show) seek(project().durationMs)
    refresh()
    if (isOpen()) renderPanel()
  }
  panel.addEventListener('change',async event=>{
    const control=event.target
    if (locked()) return
    if (control.matches('[data-thumbnail-duration]') && clip() && Number.isFinite(control.valueAsNumber)) {
      clip().duration=limit(control.valueAsNumber*1000)
      commit(true)
    }
    if (!control.matches('[data-thumbnail-upload]') || !control.files[0]) return
    const owner=project()
    try {
      const asset=await localImage(control.files[0])
      if (project()!==owner || locked()) return
      owner.document.thumbnail={image:asset,duration:clip()?.duration ?? 2000}
      commit(owner.hasMedia)
    } catch(error) {notice(error.message)}
  })
  function remove(event) {
    if (locked() || !event.target.closest('[data-thumbnail-remove]') || !clip()) return
    delete project().document.thumbnail
    seek(project().durationMs)
    commit()
  }
  panel.addEventListener('click',remove)
  lane.addEventListener('click',event=>{
    remove(event)
    if (!locked() && event.target.closest('[data-thumbnail-clip]')) {
      seek(project().durationMs)
      open()
    }
  })
  lane.addEventListener('pointerdown',event=>{
    if (!event.target.closest('[data-thumbnail-edge]') || locked() || event.button!==0) return
    event.preventDefault()
    drag={pointer:event.pointerId,x:event.clientX,old:clip().duration,scale:duration()/lane.clientWidth,owner:project()}
    lane.setPointerCapture(event.pointerId)
  })
  lane.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointer || project()!==drag.owner || locked()) return
    clip().duration=limit(drag.old+(event.clientX-drag.x)*drag.scale)
    refresh()
  })
  for (const type of ['pointerup','pointercancel','lostpointercapture']) lane.addEventListener(type,event=>{
    if (event.pointerId!==drag?.pointer) return
    const done=drag
    drag=undefined
    if (project()!==done.owner) return
    if (event.type!=='pointerup' || locked()) {
      clip().duration=done.old
      refresh()
    } else {open();commit(true)}
  })
  return {renderLane,renderPanel,paint}
}
