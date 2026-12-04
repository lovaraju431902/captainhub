import { entrances, exits, transitionWindow } from '../shared/caption-transitions.mjs'
import { overlayFont } from '../shared/canvas-backgrounds.mjs'
import { typefaces } from '../shared/fonts.mjs'
import { localImage } from './local-media.mjs'

const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const entriesFor = project => project.document.canvas?.overlays ?? []
const label = item => item.kind==='image' ? item.image.name : item.text
const seconds = ms => (ms/1000).toFixed(2)

export function setupTimedOverlays({panel,lane,frame,video,project,time,duration,change,seek,repaint,openPanel,isOpen,locked,notice,escape,icon}) {
  let selection, drag, placementDrag, activeFonts
  const handles = frame.querySelector('#overlay-placement')
  const artwork = frame.querySelector('#canvas-artwork')
  const handleById = new Map()
  const entries = () => entriesFor(project())
  const selected = () => entries().find(item=>item.id===selection)
  const limit = () => project().hasMedia ? project().durationMs : Math.max(duration(),3000)
  const setEntries = items => { project().document.canvas = {...project().document.canvas,overlays:items} }
  const options = (choices,value) => choices.map(([id,name])=>'<option value="'+id+'"'+(value===id?' selected':'')+'>'+name+'</option>').join('')
  const fontStyle = name => {
    const face = overlayFont(name)
    return face ? ' style="font-family:&quot;'+escape(face.family)+'&quot;,sans-serif;font-weight:'+face.weight+'"' : ''
  }
  function loadFaces(fonts) {
    return import('./animated-preview.tsx').then(module=>module.loadFontPickerFaces(fonts.map(overlayFont).filter(Boolean)))
  }
  function paint() {
    if (!project()) return
    const items = entries()
    const names = [...new Set(items.filter(item=>item.font).map(item=>item.font))].sort()
    const signature = names.join('|')
    if (activeFonts !== signature) {
      activeFonts = signature
      if (names.length) void loadFaces(names).then(paint).catch(()=>{})
    }
    handles.hidden = !isOpen() || locked()
    if (handles.hidden) return
    const viewport = frame.getBoundingClientRect()
    if (!viewport.width || !viewport.height) return
    const visible = new Set()
    for (const group of artwork.querySelectorAll('[data-timed-overlay]')) {
      const item = items[Number(group.dataset.timedOverlay)]
      const bounds = group.querySelector('text,image')?.getBoundingClientRect()
      if (!item || !bounds?.width || !bounds.height) continue
      visible.add(item.id)
      let handle = handleById.get(item.id)
      if (!handle) {
        handle = document.createElement('button')
        handle.className='overlay-handle'
        handle.type='button'
        handle.dataset.positionOverlay=item.id
        handleById.set(item.id,handle)
        handles.append(handle)
      }
      handle.classList.toggle('is-selected',item.id===selection)
      handle.setAttribute('aria-label','Move '+label(item)+'. Drag or use arrow keys.')
      const width = Math.max(24,bounds.width+6)
      const height = Math.max(22,bounds.height+6)
      const left = bounds.left-viewport.left+(bounds.width-width)/2
      const top = bounds.top-viewport.top+(bounds.height-height)/2
      Object.assign(handle.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
    }
    for (const [id,handle] of handleById) {
      if (!visible.has(id)) {
        handle.remove()
        handleById.delete(id)
      }
    }
  }

  function renderLane() {
    const rows = []
    const clips = [...entries()].sort((a,b)=>a.start-b.start).map(item=>{
      let row = rows.findIndex(end=>end<=item.start)
      if (row<0) row=rows.length
      rows[row]=item.end
      const start=item.start/duration()*100, width=(item.end-item.start)/duration()*100
      return '<button type="button" class="timed-overlay-clip" data-overlay-clip="'+item.id+'" aria-pressed="'+(item.id===selection)+
        '" style="left:'+start+'%;width:'+Math.max(.3,width)+'%;top:'+(4+25*row)+'px" title="'+escape(label(item))+'">'+escape(label(item))+'</button>'
    })
    lane.closest('.timeline').style.setProperty('--overlay-lane-height',Math.max(34,9+25*rows.length)+'px')
    lane.innerHTML=clips.join('')
  }
  function renderPanel() {
    const item = selected()
    panel.innerHTML = '<div class="timed-overlays-panel"><div class="timed-add"><button type="button" class="button primary" data-new-overlay-text>'+
      icon('type')+' Add text</button><label class="button secondary timed-upload">'+icon('upload')+
      ' Upload PNG<input type="file" accept="image/png,.png" data-new-overlay-image aria-label="Upload PNG overlay"></label></div>'+
      (entries().length ? '<section class="timed-group"><h3>Layers</h3><div class="timed-list" aria-label="Overlay layers">'+entries().map(entry=>
        '<button class="button secondary" type="button" data-edit-overlay="'+entry.id+'" aria-pressed="'+(entry.id===selection)+'">'+
        '<span class="timed-layer-symbol" aria-hidden="true">'+icon(entry.kind==='text'?'type':'film')+'</span>'+
        '<span class="timed-layer-name">'+escape(label(entry))+'</span><small>'+seconds(entry.start)+'s</small></button>').join('')+'</div></section>' :
        '<p class="timed-empty">Add a PNG or text layer at the playhead.</p>')+
      (item ? '<div class="timed-settings">'+
        '<div class="timed-drag-hint"><span aria-hidden="true">'+icon('move')+'</span><span>Drag on the video to position</span>'+
        '<button type="button" class="link-button" data-center-overlay>Center</button></div>'+
        '<section class="timed-group timed-card"><h3>Appearance</h3>'+
        (item.kind==='text' ? '<label>Text<textarea rows="2" maxlength="300" data-overlay-field="text">'+escape(item.text)+'</textarea></label>'+
          '<div class="timed-type-row"><details class="timed-font font-picker"><summary aria-label="Overlay font"><span'+fontStyle(item.font)+'>'+
          escape(item.font||'Default font')+'</span>'+icon('chevron-right')+'</summary><div class="font-menu">'+
          ['',...typefaces].map(name=>'<button type="button" data-overlay-font="'+escape(name)+'" aria-pressed="'+(name===(item.font||''))+'"'+fontStyle(name)+'>'+escape(name||'Default font')+'</button>').join('')+
          '</div></details><label class="timed-color" title="Text color"><input type="color" aria-label="Overlay text color" data-overlay-field="color" value="'+item.color+'"></label></div>' : '')+
        '<label class="timed-scale"><span>Scale <output>'+item.size+'%</output></span><input type="range" min="3" max="100" aria-label="Overlay scale" data-overlay-field="size" value="'+item.size+'"></label></section>'+
        '<section class="timed-group timed-card"><h3>Timing</h3><div class="timed-pair"><label>Start (s)<input type="number" min="0" step=".01" data-overlay-field="start" value="'+seconds(item.start)+'"></label>'+
        '<label>End (s)<input type="number" min=".001" step=".01" data-overlay-field="end" value="'+seconds(item.end)+'"></label></div></section>'+
        '<section class="timed-group timed-card"><h3>Transitions</h3><div class="timed-pair"><label>Entrance<select data-overlay-field="in">'+options(entrances,item.in)+'</select></label>'+
        '<label>Exit<select data-overlay-field="out">'+options(exits,item.out)+'</select></label></div></section>'+
        '<button type="button" class="button timed-remove" data-delete-overlay>'+icon('trash-2')+' Remove layer</button></div>' : '')+'</div>'
    paint()
  }
  function commit() {
    setEntries([...entries()])
    change()
    renderLane()
    repaint()
  }
  function select(id) {
    selection=id
    const item=selected()
    if (!item) return
    const length=item.end-item.start
    const lead=transitionWindow(item.in,length,1000)
    seek(Math.min(item.end-1,item.start+Math.round(Math.min(length/2,lead+30))))
    if (isOpen()) renderPanel()
    else openPanel()
    renderLane()
  }
  function add(kind, asset) {
    const max=limit()
    if (entries().length>=24 || !max) return notice('A project can have up to 24 overlay layers.')
    if (asset && entries().reduce((sum,item)=>sum+(item.image?.data.length||0),asset.data.length)>2_000_000) return notice('Choose a smaller PNG. The project overlay image limit has been reached.')
    const start=clamp(time(),0,Math.max(0,max-100))
    const item={id:crypto.randomUUID(),kind,start,end:Math.min(max,start+3000),x:50,y:50,size:kind==='text'?8:35,
      in:'zoom',out:'fade',...(asset?{image:asset}:{text:'Your text',color:'#ffffff'})}
    setEntries([...entries(),item])
    commit()
    select(item.id)
    if (kind==='text') {const field=panel.querySelector('[data-overlay-field="text"]');field?.focus();field?.select()}
  }
  panel.addEventListener('click',event=>{
    if (locked()) return
    const button=event.target.closest('.timed-overlays-panel button')
    if (!button) return
    if (button.hasAttribute('data-new-overlay-text')) add('text')
    else if (button.dataset.editOverlay) select(button.dataset.editOverlay)
    else if (button.hasAttribute('data-center-overlay') && selected()) {
      Object.assign(selected(),{x:50,y:50})
      commit()
    } else if (button.hasAttribute('data-overlay-font') && selected()?.kind==='text') {
      selected().font=button.dataset.overlayFont || undefined
      commit()
      renderPanel()
      panel.querySelector('.timed-font summary')?.focus()
    }
    else if (button.hasAttribute('data-delete-overlay') && selected()) {
      setEntries(entries().filter(item=>item.id!==selection))
      selection=undefined
      commit()
      renderPanel()
    }
  })
  panel.addEventListener('input',event=>{
    const field=event.target.dataset.overlayField
    const item=field && selected()
    if (!item || locked()) return
    if (field==='size' || field==='color') {
      item[field]=field==='color'?event.target.value:Number(event.target.value)
      if (field==='size') panel.querySelector('.timed-scale output').textContent=item.size+'%'
      commit()
    }
  })
  panel.addEventListener('change',async event=>{
    if (locked()) return
    const control=event.target
    if (control.hasAttribute('data-new-overlay-image')) {
      const file=control.files[0], current=project()
      if (!file) return
      control.value=''
      if (file.type!=='image/png') return notice('Choose a PNG image.')
      try {
        const asset=await localImage(file)
        if (project()===current && !locked()) add('image',asset)
      } catch (error) {notice(error.message)}
      return
    }
    const field=control.dataset.overlayField
    const item=field && selected()
    if (!item) return
    if (field==='start'||field==='end') {
      const value=Math.round(Number(control.value)*1000)
      if (control.value==='' || !Number.isFinite(value) || value<0 || value>limit() || (field==='start' ? value>=item.end : value<=item.start)) {
        control.value=seconds(item[field])
        notice('Set a start and end within the video.')
        return
      }
      item[field]=value
      control.value=seconds(value)
    } else if (field==='text') {
      if (!control.value.trim()) {control.value=item.text;return}
      item.text=control.value.trim()
    } else if (field==='in'||field==='out') item[field]=control.value
    else return
    commit()
    if (field==='in') seek(item.start)
    else if (field==='out') seek(Math.max(item.start,item.end-400))
    if (field==='text') renderPanel()
  })
  lane.addEventListener('pointerdown',event=>{
    const clip=event.target.closest('[data-overlay-clip]')
    if (!clip || locked() || event.button!==0) return
    const item=entries().find(overlay=>overlay.id===clip.dataset.overlayClip)
    if (!item) return
    drag={item,pointer:event.pointerId,left:event.clientX,start:item.start,end:item.end,duration:duration()}
    lane.setPointerCapture(event.pointerId)
  })
  lane.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointer) return
    const offset=event.clientX-drag.left
    if (!drag.moved && Math.abs(offset)<4) return
    drag.moved=true
    const length=drag.end-drag.start
    drag.item.start=clamp(drag.start+Math.round(offset/lane.clientWidth*drag.duration),0,Math.max(0,limit()-length))
    drag.item.end=drag.item.start+length
    setEntries([...entries()])
    renderLane()
    repaint()
  })
  function finish(event) {
    if (event.pointerId!==drag?.pointer) return
    const previous=drag
    drag=undefined
    if (event.type==='pointercancel') {
      Object.assign(previous.item,{start:previous.start,end:previous.end})
      setEntries([...entries()])
      renderLane()
      repaint()
    } else {
      if (previous.moved) commit()
      select(previous.item.id)
    }
  }
  lane.addEventListener('pointerup',finish)
  lane.addEventListener('pointercancel',finish)
  lane.addEventListener('click',event=>{
    const id=event.target.closest('[data-overlay-clip]')?.dataset.overlayClip
    if (event.detail===0 && id && !locked()) select(id)
  })
  handles.addEventListener('pointerdown',event=>{
    const id=event.target.closest('[data-position-overlay]')?.dataset.positionOverlay
    if (!id || locked() || event.button!==0 || placementDrag) return
    const item=entries().find(entry=>entry.id===id)
    const rect=frame.getBoundingClientRect()
    if (!item || !rect.width || !rect.height) return
    event.preventDefault()
    if (!video.paused) video.pause()
    placementDrag={item,owner:project(),pointer:event.pointerId,left:event.clientX,top:event.clientY,x:item.x,y:item.y,width:rect.width,height:rect.height}
    handles.setPointerCapture(event.pointerId)
    handles.classList.add('dragging')
    selection=id
    paint()
  })
  handles.addEventListener('pointermove',event=>{
    const drag=placementDrag
    if (!drag || drag.pointer!==event.pointerId || drag.owner!==project() || locked()) return
    const dx=event.clientX-drag.left, dy=event.clientY-drag.top
    if (!drag.moved && Math.hypot(dx,dy)<2) return
    drag.moved=true
    drag.item.x=clamp(drag.x+100*dx/drag.width,0,100)
    drag.item.y=clamp(drag.y+100*dy/drag.height,0,100)
    setEntries([...entries()])
    repaint()
  })
  function finishPlacement(event) {
    const drag=placementDrag
    if (!drag || event.pointerId!==drag.pointer) return
    placementDrag=undefined
    handles.classList.remove('dragging')
    if (drag.owner!==project()) return
    if (event.type!=='pointerup' || locked()) {
      Object.assign(drag.item,{x:drag.x,y:drag.y})
      setEntries([...entries()])
      repaint()
    } else if (drag.moved) commit()
    renderLane()
    if (isOpen()) renderPanel()
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) handles.addEventListener(event,finishPlacement)
  handles.addEventListener('keydown',event=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key]
    const id=event.target.dataset.positionOverlay
    const item=id && entries().find(entry=>entry.id===id)
    if (!delta || !item || locked()) return
    event.preventDefault()
    selection=id
    const multiplier=event.shiftKey?5:1
    item.x=clamp(item.x+delta[0]*multiplier,0,100)
    item.y=clamp(item.y+delta[1]*multiplier,0,100)
    commit()
    if (isOpen()) renderPanel()
  })
  new ResizeObserver(paint).observe(frame)
  return {renderPanel,renderLane,paint}
}
