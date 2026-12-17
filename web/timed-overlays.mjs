import { featherControls, shapeOptions } from '../shared/layer-artwork.mjs'
import {pngMotionPresets} from '../shared/png-motion-presets.mjs'
import { cueMotion, entrances, exits, transitionWindow } from '../shared/caption-transitions.mjs'
import { overlayFont } from '../shared/canvas-backgrounds.mjs'
import { projectFont, projectFonts, teluguFontFiles, typefaces } from '../shared/fonts.mjs'
import { localImage } from './local-media.mjs'
import { imageEffects, textBackgroundArtwork, textBackgrounds } from '../shared/overlay-styles.mjs'
import { clipSlot } from './timeline-clips.mjs'
import { catalog } from '../shared/styles.mjs'
import { depthControls, groupCameraModes, overlayPositionAt } from '../shared/overlay-motion.mjs'

const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const entriesFor = project => project.document.canvas?.overlays ?? []
const label = item => item.kind==='image' ? item.image.name : item.kind==='shape' ? (shapeOptions.find(([id])=>id===item.shape)?.[1]??'Shape') : item.text
const seconds = ms => (ms/1000).toFixed(2)


export function setupTimedOverlays({panel,lane,frame,video,project,time,duration,change,seek,repaint,refreshArtwork,openPanel,isOpen,locked,notice,escape,icon}) {
  let selection, drag, placementDrag, activeFonts
  const handles = frame.querySelector('#overlay-placement')
  const templateOptions = [['','Manual styling'],...catalog.filter(preset=>preset.style.preset).map(preset=>[preset.id,escape(preset.label)])]
  const handleById = new Map()
  const entries = () => entriesFor(project())
  const selected = () => entries().find(item=>item.id===selection)
  const groups = () => project().document.canvas?.overlayGroups ?? []
  const groupFor=item=>groups().find(group=>group.id===item.groupId)
  const limit = () => project().hasMedia ? project().durationMs : Math.max(duration(),3000)
  const setEntries = items => { project().document.canvas = {...project().document.canvas,overlays:items} }
  const options = (choices,value) => choices.map(([id,name])=>'<option value="'+id+'"'+(value===id?' selected':'')+'>'+name+'</option>').join('')
  const fontSettings = () => project().document.style
  const fontKey = item => item.font==='uploaded' && (item.fontId || fontSettings().uploadedFont?.id) ? 'uploaded:'+(item.fontId || fontSettings().uploadedFont.id) : item.font || ''
  const isUpload = name => name?.startsWith('uploaded:')
  const fontName = name => isUpload(name) ? projectFont(fontSettings(),name.slice(9))?.name || 'Uploaded font' : name || 'Default font'
  const resolveFace = name => isUpload(name) ? overlayFont('uploaded',projectFont(fontSettings(),name.slice(9))) : overlayFont(name)
  const fontStyle = name => {
    const face = resolveFace(name)
    return face ? ' style="font-family:&quot;'+escape(face.family)+'&quot;,sans-serif;font-weight:'+face.weight+'"' : ''
  }
  function loadFaces(fonts) {
    return import('./animated-preview.tsx').then(module=>module.loadFontPickerFaces(fonts.map(resolveFace).filter(Boolean)))
  }
  function paint() {
    if (!project()) return
    const items = entries()
    const names = [...new Set(items.flatMap(item=>[fontKey(item),/\p{Script=Telugu}/u.test(item.text??'')?'Noto Sans Telugu':null]).filter(Boolean))].sort()
    const signature = names.join('|')
    if (activeFonts !== signature) {
      activeFonts = signature
      if (names.length) void loadFaces(names).then(refreshArtwork).catch(()=>{})
    }
    handles.hidden = !isOpen() || locked()
    if (handles.hidden) return
    const viewport = frame.getBoundingClientRect()
    if (!viewport.width || !viewport.height) return
    const visible = new Set()
    for (const group of frame.querySelectorAll('#canvas-artwork [data-timed-overlay], #below-video-artwork [data-timed-overlay], :is(#styled-overlay-preview,#behind-overlay-preview) :is([data-timed-overlay],[data-styled-overlay])')) {
      const item = group.dataset.styledOverlay ? items.find(entry=>entry.id===group.dataset.styledOverlay) : items[Number(group.dataset.timedOverlay)]
      const bounds = group.querySelector('[data-overlay-content],[data-caption-page],[data-caption-big]')?.getBoundingClientRect()
      if (!item || !bounds?.width || !bounds.height) continue
      visible.add(item.id)
      let handle = handleById.get(item.id)
      if (!handle) {
        handle = document.createElement('button')
        handle.className='overlay-handle'
        handle.type='button'
        handle.dataset.positionOverlay=item.id
        handle.innerHTML='<span data-resize-overlay="width" aria-hidden="true"></span><span data-resize-overlay="height" aria-hidden="true"></span><span data-resize-overlay="both" aria-hidden="true"></span>'
        handleById.set(item.id,handle)
        handles.append(handle)
      }
      handle.classList.toggle('is-selected',item.id===selection)
      handle.style.zIndex=item.id===selection ? 100 : items.indexOf(item)
      handle.setAttribute('aria-label','Move '+label(item)+'. Drag or use arrow keys.')
      Object.assign(handle.style,{left:(bounds.left-viewport.left-frame.clientLeft)+'px',top:(bounds.top-viewport.top-frame.clientTop)+'px',width:bounds.width+'px',height:bounds.height+'px'})
    }
    for (const [id,handle] of handleById) {
      if (!visible.has(id)) {
        handle.remove()
        handleById.delete(id)
      }
    }
  }

  function renderLane() {
    const placed=[]
    const total=duration()
    for (const item of [...entries()].reverse()) {
      const row=Math.max(0,...placed.filter(above=>above.start<item.end&&above.end>item.start).map(above=>above.row+1))
      const position='left:'+item.start/total*100+'%;width:'+(item.end-item.start)/total*100+'%;top:'+(4+25*row)+'px'
      const button='<button type="button" class="timed-overlay-clip" data-overlay-clip="'+item.id+'" aria-pressed="'+(item.id===selection)+
        '" title="'+escape(label(item))+' · Drag an edge to trim."><span class="overlay-clip-label">'+escape(label(item))+
        '</span><span class="effect-handle start" data-overlay-trim="start" aria-hidden="true"></span><span class="effect-handle end" data-overlay-trim="end" aria-hidden="true"></span></button>'
      placed.push({start:item.start,end:item.end,row,markup:clipSlot(position,button,'data-remove-overlay-clip="'+item.id+'"','Delete overlay')})
    }
    lane.closest('.timeline').style.setProperty('--overlay-lane-height',Math.max(34,34+25*Math.max(0,...placed.map(item=>item.row)))+'px')
    lane.innerHTML=placed.map(item=>item.markup).join('')
  }
  function range(field,name,value,min,max) {
    return '<label class="timed-scale"><span>'+name+' <output>'+value+'%</output></span><input type="range" min="'+min+'" max="'+max+'" aria-label="'+name+'" data-overlay-field="'+field+'" value="'+value+'"></label>'
  }
  function backgrounds(item) {
    return '<details class="overlay-background-picker"'+(item.textBackground?' open':'')+'><summary>Text background</summary><div class="overlay-background-grid">'+
      [{id:'',name:'None'},...textBackgrounds].map(({id,name})=>'<button type="button" data-overlay-background="'+id+'" aria-pressed="'+((item.textBackground??'')===id)+'"><svg viewBox="0 0 65 24" aria-hidden="true">'+
        (id ? textBackgroundArtwork(id,'overlay-swatch-'+id,2,3,61,18)+'<text x="32.5" y="16" text-anchor="middle" fill="white">Aa</text>' : '<path d="M25 17L40 7" stroke="currentColor"/>')+
        '</svg><span>'+name+'</span></button>').join('')+'</div></details>'
  }
  function depthPanel(item){
    const group=groupFor(item)
    const transform=group?.transform??item.depth??{}
    return '<details class="overlay-depth"'+(group||item.depth?' open':'')+'><summary>3D &amp; grouping</summary>'+
      '<label>Parent group<select data-overlay-field="groupId">'+options([['','Independent layer'],
        ...groups().map((entry,index)=>[entry.id,'Group '+(index+1)]),['new','Create a group']],item.groupId??'')+'</select></label>'+
      '<p>'+ (group?'Transforms move all layers in this group.':'Adjust the depth or angle of this layer.')+'</p>'+
      (group?'<div class="timed-pair"><label>Camera move<select data-overlay-field="groupCamera">'+options([['','Off'],...groupCameraModes],group.camera??'')+
        '</select></label><label>Speed<select data-overlay-field="groupCameraMs">'+options([['250','Rapid'],['450','Quick'],['900','Smooth']],String(group.cameraMs??450))+
        '</select></label></div>':'')+
      '<div class="timed-pair">'+depthControls.map(([key,name,min,max,fallback])=>
        '<label>'+name+'<input type="range" min="'+min+'" max="'+max+'" value="'+(transform[key]??fallback)+
        '" data-overlay-depth="'+key+'"></label>').join('')+'</div></details>'
  }
  function animationCards(item){
    return '<details class="png-motion"'+(item.kind==='image'?' style="--png-motion-image:url('+item.image.data+')"':'')+'><summary>Preview entrance and exit</summary>'+
      '<div class="png-motion-tabs" aria-label="Animation phase"><button type="button" data-png-phase="in" aria-pressed="true">Enter</button>'+
      '<button type="button" data-png-phase="out" aria-pressed="false">Exit</button></div>'+
      [['in',entrances],['out',exits]].map(([phase,choices])=>'<div class="png-motion-grid" data-png-grid="'+phase+'"'+(phase==='out'?' hidden':'')+'>'+
        choices.map(([id,label])=>'<button type="button" data-png-animation="'+id+'" data-png-direction="'+phase+'" aria-pressed="'+
          (item[phase]===id)+'"><span class="png-motion-art"><span class="png-motion-image">'+(item.kind==='text'?'<span'+fontStyle(fontKey(item))+'>'+escape(item.text.slice(0,28))+'</span>':'')+'</span></span><span>'+label+'</span></button>').join('')+'</div>').join('')+
      '</details>'
  }
  let pngPreview
  function stopPngPreview(){
    if(!pngPreview)return
    cancelAnimationFrame(pngPreview.frame)
    pngPreview.node?.classList.remove('preview-overlay-transition')
    frame.classList.remove('overlay-transition-preview')
    pngPreview=undefined
  }
  function startPngPreview(button){
    if(pngPreview?.button===button||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    stopPngPreview()
    const direction=button.dataset.pngDirection
    const item=selected()
    if(!item)return
    const index=entries().indexOf(item)
    const selector='[data-styled-overlay="'+item.id+'"] [data-caption-page], [data-timed-overlay="'+index+'"] [data-overlay-content]'
    const duration=1250
    const start=performance.now()
    const style={in:'none',out:'none',[direction]:button.dataset.pngAnimation}
    const active={button}
    frame.classList.add('overlay-transition-preview')
    pngPreview=active
    const tick=now=>{
      if(!button.isConnected){stopPngPreview();return}
      const image=frame.querySelector(selector)
      if(active.node!==image){active.node?.classList.remove('preview-overlay-transition');active.node=image}
      if(!image){active.frame=requestAnimationFrame(tick);return}
      image.classList.add('preview-overlay-transition')
      const pose=cueMotion(style,(now-start)%(duration+250),0,duration,1000)
      image.style.setProperty('--preview-move',pose.x*40+'% '+pose.y*40+'%')
      image.style.setProperty('--preview-rotate',pose.rotation+'deg')
      image.style.setProperty('--preview-scale',pose.sx+' '+pose.sy)
      image.style.setProperty('--preview-opacity',pose.opacity)
      image.style.setProperty('--preview-blur',pose.blur*8+'px')
      image.style.setProperty('--preview-clip',(1-pose.reveal)*100+'%')
      active.frame=requestAnimationFrame(tick)
    }
    active.frame=requestAnimationFrame(tick)
  }
  for(const type of ['pointerover','focusin'])panel.addEventListener(type,event=>{
    const button=event.target.closest('[data-png-animation]')
    if(button)startPngPreview(button)
  })
  for(const type of ['pointerout','focusout'])panel.addEventListener(type,event=>{
    if(pngPreview&&!pngPreview.button.contains(event.relatedTarget))stopPngPreview()
  })
  function renderPanel() {
    stopPngPreview()
    const item = selected()
    const layers=[...entries()].reverse()
    const index=layers.indexOf(item)
    panel.innerHTML = '<div class="timed-overlays-panel"><div class="timed-add"><button type="button" class="button primary" data-new-overlay-text>'+
      icon('type')+' Add text</button><label class="button secondary timed-upload">'+icon('upload')+
      ' Upload image<input type="file" accept="image/png,image/jpeg,image/webp" data-new-overlay-image aria-label="Upload image overlay"></label><button type="button" class="button secondary" data-new-overlay-shape>Add shape</button></div>'+
      (layers.length ? '<section class="timed-group"><h3>Layers · Front to back</h3><div class="timed-list" aria-label="Overlay layers">'+layers.map(entry=>
        '<button class="button secondary" type="button" data-edit-overlay="'+entry.id+'" aria-pressed="'+(entry.id===selection)+'">'+
        '<span class="timed-layer-symbol" aria-hidden="true">'+icon(entry.kind==='text'?'type':'film')+'</span>'+
        '<span class="timed-layer-name">'+escape(label(entry))+'</span><small>'+seconds(entry.start)+'s</small></button>').join('')+'</div></section>' :
        '<p class="timed-empty">Add an image, shape, or text layer at the playhead.</p>')+
      (item ? '<div class="timed-settings">'+
        '<div class="timed-pair"><button type="button" class="button secondary" data-stack-overlay="1"'+(index===0?' disabled':'')+
        '>Bring forward</button><button type="button" class="button secondary" data-stack-overlay="-1"'+(index===layers.length-1?' disabled':'')+'>Send backward</button></div>'+
        '<div class="timed-drag-hint"><span aria-hidden="true">'+icon('move')+'</span><span>Drag on the video to position</span>'+
        '<button type="button" class="link-button" data-center-overlay>Center</button></div>'+
        '<section class="timed-group timed-card"><h3>Appearance</h3>'+
        (item.kind==='shape' ? '<label>Shape<select data-overlay-field="shape">'+options(shapeOptions,item.shape)+'</select></label>'+
          '<label>Fill color <input type="color" data-overlay-field="color" value="'+item.color+'"></label>'+
          '<label>Rotation <input type="range" min="-180" max="180" value="'+(item.rotation??0)+'" data-overlay-field="rotation"></label>'+
          '<label>Layer placement<select data-overlay-field="shapePlacement">'+options([['top','Above video clips'],['below','Below video clips'],['person','Behind person']],item.behindPerson?'person':item.belowVideo?'below':'top')+'</select></label>' :
          item.kind==='text' ? '<label>Text<textarea rows="2" maxlength="300" data-overlay-field="text">'+escape(item.text)+'</textarea></label>'+
          '<label>Template style<select data-overlay-field="template">'+options(templateOptions,item.template??'')+'</select></label>'+
          '<div class="timed-type-row"><details class="timed-font font-picker"><summary aria-label="Overlay font"><span'+fontStyle(fontKey(item))+'>'+
          escape(fontName(fontKey(item)))+'</span>'+icon('chevron-right')+'</summary><div class="font-menu">'+
          ['',...projectFonts(fontSettings()).map(font=>'uploaded:'+font.id),...typefaces].map(name=>'<button type="button" data-overlay-font="'+escape(name)+'" aria-pressed="'+(name===fontKey(item))+'"'+fontStyle(name)+'>'+escape(fontName(name))+
            (teluguFontFiles.has(resolveFace(name)?.file)?' <span class="font-script-sample" lang="te">తెలుగు</span>':'')+'</button>').join('')+
          '</div></details><label class="timed-color" title="Text color"><input type="color" aria-label="Overlay text color" data-overlay-field="'+(item.template?'templateColor':'color')+'" value="'+(item.templateColor??item.color??'#ffffff')+'"></label></div>'+
          (item.template?'<div class="timed-pair"><label>Accent color<input type="color" data-overlay-field="templateAccent" value="'+(item.templateAccent??'#f6ca62')+'"></label>'+
          '<button type="button" class="button secondary" data-reset-overlay-style>Restore template styling</button></div>':backgrounds(item))+
          '<button type="button" class="button secondary" data-behind-overlay aria-pressed="'+Boolean(item.behindPerson)+'">'+icon('layers')+' Behind person</button>'+
          '<label>Count up<select data-overlay-field="countMs">'+options([['','Off'],['1000','1 second'],['2000','2 seconds']],String(item.countMs??''))+'</select></label>' :
          '<label>Motion preset<select data-overlay-field="motionPreset"><option value="">None</option>'+['Movement','Dynamic','Zoom','Effects'].map(category=>
            '<optgroup label="'+category+'">'+options(Object.entries(pngMotionPresets).filter(([,preset])=>preset[0]===category).map(([name])=>[name,name]),item.motionPreset??'')+'</optgroup>').join('')+'</select></label>'+
          (item.motionPreset?'<label>Preset duration (ms)<input type="range" min="150" max="10000" step="50" value="'+(item.motionDuration??900)+'" data-overlay-field="motionDuration"></label>'+
            '<label>Preset intensity<input type="range" min="0" max="150" value="'+(item.motionIntensity??100)+'" data-overlay-field="motionIntensity"></label>':'')+
          '<label>Path easing<select data-overlay-field="motionEase">'+options([['linear','Linear'],['ease-in','Ease in'],['ease-out','Ease out'],['ease-in-out','Smooth']],item.motionEase??'ease-in-out')+'</select></label>'+
          '<p>Move the playhead, then drag or adjust a motion control.</p>'+
          [['scale','Motion scale',10,250,100],['rotation','Motion rotation',-180,180,0],['opacity','Motion opacity',0,100,100]].map(([key,label,min,max,fallback])=>
            '<label>'+label+'<input type="range" data-motion-value="'+key+'" min="'+min+'" max="'+max+'" value="'+(overlayPositionAt(item,time())[key]??fallback)+'"></label>').join('')+
          (item.motionPositions?.length?'<button type="button" class="button secondary" data-clear-motion>Clear motion path</button>':'')+
          '<label>PNG effect<select data-overlay-field="imageEffect">'+options([['','None'],...imageEffects],item.imageEffect??'')+'</select></label>'+
          '<button type="button" class="button secondary" data-remove-png-background>Remove background</button>'+
          '<button type="button" class="button secondary" data-download-overlay>'+icon('download')+' Download PNG</button>'+featherControls(item.feather,'data-overlay-feather'))+
        range('size','Scale',item.size,3,100)+'<div class="timed-pair">'+range('widthScale','Width',item.widthScale??100,25,300)+range('heightScale','Height',item.heightScale??100,25,300)+'</div></section>'+
        '<section class="timed-group timed-card"><h3>Timing</h3><div class="timed-pair"><label>Start (s)<input type="number" min="0" step=".01" data-overlay-field="start" value="'+seconds(item.start)+'"></label>'+
        '<label>End (s)<input type="number" min=".001" step=".01" data-overlay-field="end" value="'+seconds(item.end)+'"></label></div></section>'+
        '<section class="timed-group timed-card"><h3>Transitions</h3><div class="timed-pair"><label>Entrance<select data-overlay-field="in">'+options(entrances,item.in)+'</select></label>'+
        '<label>Exit<select data-overlay-field="out">'+options(exits,item.out)+'</select></label></div>'+
        animationCards(item)+'</section>'+depthPanel(item)+
        '<button type="button" class="button timed-remove" data-delete-overlay>'+icon('trash-2')+' Remove layer</button></div>' : '')+'</div>'
    paint()
  }
  function commit() {
    const canvas=project().document.canvas
    if(canvas?.overlayGroups)canvas.overlayGroups=groups().filter(group=>entries().some(item=>item.groupId===group.id))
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
  function add(kind, asset, isPaper=false) {
    const max=limit()
    if (entries().length>=24 || !max) return notice('A project can have up to 24 overlay layers.')
    if (asset && entries().reduce((sum,item)=>sum+(item.image?.data.length||0),asset.data.length)>2_000_000) return notice('Choose a smaller PNG. The project overlay image limit has been reached.')
    const start=clamp(time(),0,Math.max(0,max-100))
    const item={id:crypto.randomUUID(),kind,start,end:Math.min(max,start+3000),x:50,y:50,size:isPaper?88:kind==='text'?8:35,
      in:'zoom',out:'fade',...(kind==='shape'?{shape:'circle',color:'#ff403b',in:'none',out:'none'}:asset?{image:asset}:{text:'Your text',color:'#ffffff'})}
    setEntries(isPaper?[item,...entries()]:[...entries(),item])
    commit()
    select(item.id)
    if (kind==='text') {const field=panel.querySelector('[data-overlay-field="text"]');field?.focus();field?.select()}
    return item
  }
  function remove(id) {
    setEntries(entries().filter(item=>item.id!==id))
    if (selection===id) selection=undefined
    commit()
    if (isOpen()) renderPanel()
  }
  panel.addEventListener('click',async event=>{
    if (locked()) return
    const button=event.target.closest('.timed-overlays-panel button')
    if (!button) return
    if(button.hasAttribute('data-clear-motion') && selected()?.kind==='image'){
      delete selected().motionPositions
      commit()
      return
    }
    if(button.dataset.pngPhase){
      stopPngPreview()
      const group=button.closest('.png-motion')
      for(const tab of group.querySelectorAll('[data-png-phase]'))tab.setAttribute('aria-pressed',tab===button)
      for(const grid of group.querySelectorAll('[data-png-grid]'))grid.hidden=grid.dataset.pngGrid!==button.dataset.pngPhase
      return
    }
    if(button.dataset.pngAnimation&&selected()?.kind==='image'){
      const phase=button.dataset.pngDirection
      selected()[phase]=button.dataset.pngAnimation
      const control=panel.querySelector('[data-overlay-field="'+phase+'"]')
      control.value=selected()[phase]
      for(const card of button.closest('.png-motion-grid').querySelectorAll('button'))card.setAttribute('aria-pressed',card===button)
      commit()
      return
    }
    if (button.hasAttribute('data-new-overlay-text')) add('text')
    else if (button.hasAttribute('data-new-overlay-shape')) add('shape')
    else if (button.hasAttribute('data-remove-png-background') && selected()?.kind==='image') {
      const owner=project(), item=selected(), original=item.image
      button.disabled=true
      try {
        const response=await fetch('/api/image-matte',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:original.data}),
        }).catch(()=>null)
        if(!response)throw new Error('Could not reach the background remover. Check your connection and retry.')
        const result=await response.json().catch(()=>null)
        if(!response.ok||!result?.image)throw new Error(result?.error||'Could not remove the background.')
        const bytes=Uint8Array.from(atob(result.image.split(',')[1]),letter=>letter.charCodeAt(0))
        const image=await localImage(new File([bytes],original.name,{type:'image/png'}),960,true)
        const total=entries().reduce((sum,entry)=>sum+(entry===item?0:entry.image?.data.length||0),image.data.length)
        if(total>2_000_000)throw new Error('This cutout would exceed the project image size limit.')
        if(project()===owner && entries().includes(item) && item.image===original && !locked()){
          item.image=image
          commit()
        }
      } catch(error) {notice(error.message)}
      finally {button.disabled=false}
    }
    else if (button.hasAttribute('data-download-overlay') && selected()?.image) {
      const {name,data}=selected().image
      const link=document.createElement('a')
      link.href=data
      link.download=/\.png$/i.test(name)?name:name+'.png'
      link.click()
    }
    else if (button.dataset.stackOverlay && selected()) {
      const items=[...entries()]
      const index=items.indexOf(selected()), to=index+Number(button.dataset.stackOverlay)
      if (to>=0 && to<items.length) {
        const [layer]=items.splice(index,1)
        items.splice(to,0,layer)
        setEntries(items)
        commit()
        renderPanel()
      }
    }
    else if (button.dataset.editOverlay) select(button.dataset.editOverlay)
    else if (button.hasAttribute('data-center-overlay') && selected()) {
      Object.assign(selected(),{x:50,y:50})
      commit()
    } else if (button.hasAttribute('data-overlay-font') && selected()?.kind==='text') {
      const value=button.dataset.overlayFont
      selected().font=isUpload(value)?'uploaded':value || undefined
      selected().fontId=isUpload(value)?value.slice(9):undefined
      commit()
      renderPanel()
      panel.querySelector('.timed-font summary')?.focus()
    } else if (button.hasAttribute('data-overlay-background') && selected()?.kind==='text') {
      selected().textBackground=button.dataset.overlayBackground || undefined
      commit()
      for (const option of panel.querySelectorAll('[data-overlay-background]')) option.setAttribute('aria-pressed',option===button)
    }
    else if(button.hasAttribute('data-behind-overlay') && selected()){
      const item=selected()
      item.behindPerson=!item.behindPerson
      commit()
      button.setAttribute('aria-pressed',item.behindPerson)
    }
    else if (button.hasAttribute('data-reset-overlay-style') && selected()) {
      for(const field of ['font','fontId','templateColor','templateAccent'])delete selected()[field]
      commit()
      renderPanel()
    }
    else if (button.hasAttribute('data-delete-overlay') && selected()) remove(selection)
  })
  panel.addEventListener('input',event=>{
    const feather=event.target.dataset.overlayFeather
    if(feather && selected() && !locked()){
      const item=selected()
      const field=event.target
      item.feather={distance:20,intensity:0,...item.feather,[feather]:field.type==='checkbox'?field.checked:field.type==='color'?field.value:field.valueAsNumber}
      commit()
      return
    }
    const field=event.target.dataset.overlayField
    const property=event.target.dataset.overlayDepth
    if(property && selected() && !locked()){
      const item=selected()
      const group=groupFor(item)
      const values=group ? group.transform : (item.depth??={})
      values[property]=event.target.valueAsNumber
      commit()
      return
    }
    const item=field && selected()
    if (!item || locked()) return
    if (['size','widthScale','heightScale','color','templateColor','templateAccent','rotation'].includes(field)) {
      item[field]=event.target.type==='color'?event.target.value:Number(event.target.value)
      if (event.target.type!=='color') event.target.closest('label').querySelector('output')?.replaceChildren(item[field]+'%')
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
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) return notice('Choose a PNG, JPEG, or WebP image.')
      try {
        const asset=await localImage(file,960,true)
        if (project()===current && !locked()) add('image',asset)
      } catch (error) {notice(error.message)}
      return
    }
    const motionKey=control.dataset.motionValue
    if(motionKey && selected()?.kind==='image'){
      const item=selected()
      const ms=Math.round(clamp(time(),item.start,item.end))
      const points=(item.motionPositions??[{ms:item.start,x:item.x,y:item.y}]).filter(point=>point.ms!==ms)
      if(points.length>=120)return notice('This layer has reached its motion point limit.')
      const position=overlayPositionAt(item,ms)
      item.motionPositions=[...points,{...position,ms,[motionKey]:Number(control.value)}].sort((a,b)=>a.ms-b.ms)
      commit()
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
    } else if (field==='shapePlacement') {
      item.belowVideo=control.value==='below'
      item.behindPerson=control.value==='person'
    } else if (field==='shape') {
      item.shape=control.value
      renderPanel()
    } else if (field==='text') {
      if (!control.value.trim()) {control.value=item.text;return}
      item.text=control.value.trim()
    } else if(field==='countMs'){
      if(control.value && !/\d/.test(item.text)){control.value='';return notice('Add a whole number, like 100, to this text layer.')}
      item.countMs=Number(control.value)||undefined
    } else if(field==='groupCamera'||field==='groupCameraMs'){
      const group=groupFor(item)
      if(!group)return
      if(field==='groupCamera')group.camera=control.value||undefined
      else group.cameraMs=Number(control.value)
    } else if(field==='groupId'){
      if(control.value==='new'){
        if(groups().length>=24)return notice('The project can have up to 24 overlay groups.')
        const group={id:crypto.randomUUID(),transform:{...item.depth}}
        project().document.canvas.overlayGroups=[...groups(),group]
        item.groupId=group.id
      } else item.groupId=control.value||undefined
    } else if (['motionDuration','motionIntensity'].includes(field)) item[field]=Number(control.value)
    else if (['in','out','imageEffect','template','motionEase','motionPreset'].includes(field)) item[field]=control.value || undefined
    else return
    commit()
    if (field==='in') seek(item.start)
    else if (field==='out') seek(Math.max(item.start,item.end-400))
    if (field==='text'||field==='template'||field==='groupId') renderPanel()
  })
  lane.addEventListener('pointerdown',event=>{
    const clip=event.target.closest('[data-overlay-clip]')
    if (!clip || locked() || event.button!==0) return
    const item=entries().find(overlay=>overlay.id===clip.dataset.overlayClip)
    if (!item) return
    drag={item,owner:project(),edge:event.target.dataset.overlayTrim,pointer:event.pointerId,left:event.clientX,start:item.start,end:item.end,duration:duration()}
    lane.setPointerCapture(event.pointerId)
  })
  lane.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointer || drag.owner!==project() || !lane.clientWidth || locked()) return
    const offset=event.clientX-drag.left
    if (!drag.moved && Math.abs(offset)<4) return
    drag.moved=true
    const length=drag.end-drag.start
    const shift=Math.round(offset/lane.clientWidth*drag.duration)
    if (drag.edge==='start') drag.item.start=clamp(drag.start+shift,0,drag.end-Math.min(100,length))
    else if (drag.edge==='end') drag.item.end=clamp(drag.end+shift,drag.start+Math.min(100,length),limit())
    else {
      drag.item.start=clamp(drag.start+shift,0,Math.max(0,limit()-length))
      drag.item.end=drag.item.start+length
    }
    setEntries([...entries()])
    renderLane()
    repaint()
  })
  function finish(event) {
    if (event.pointerId!==drag?.pointer) return
    const previous=drag
    drag=undefined
    if (previous.owner!==project()) return
    if (event.type!=='pointerup' || locked()) {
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
  lane.addEventListener('lostpointercapture',finish)
  lane.addEventListener('keydown',event=>{
    const id=event.target.dataset.overlayClip
    const item=entries().find(layer=>layer.id===id)
    if (!item || locked() || !['ArrowLeft','ArrowRight'].includes(event.key) || !(event.altKey||event.shiftKey)) return
    event.preventDefault()
    const offset=event.key==='ArrowRight'?100:-100
    const minimum=Math.min(100,item.end-item.start)
    if (event.altKey) item.start=clamp(item.start+offset,0,item.end-minimum)
    else item.end=clamp(item.end+offset,item.start+minimum,limit())
    selection=id
    commit()
    if (isOpen()) renderPanel()
    lane.querySelector('[data-overlay-clip="'+id+'"]')?.focus()
  })
  lane.addEventListener('click',event=>{
    const deletion=event.target.closest('[data-remove-overlay-clip]')
    if (deletion && !locked()) return remove(deletion.dataset.removeOverlayClip)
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
    const artworkRect=event.target.closest('[data-position-overlay]').getBoundingClientRect()
    const position=overlayPositionAt(item,time())
    placementDrag={item,owner:project(),pointer:event.pointerId,left:event.clientX,top:event.clientY,x:position.x,y:position.y,width:rect.width,height:rect.height,
      motion:item.motionPositions,ms:Math.round(clamp(time(),item.start,item.end)),
      resize:event.target.dataset.resizeOverlay,artworkRect,widthScale:item.widthScale??100,heightScale:item.heightScale??100}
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
    if (drag.resize) {
      if (drag.resize!=='height') drag.item.widthScale=clamp(Math.round(drag.widthScale*(1+2*dx/drag.artworkRect.width)),25,300)
      if (drag.resize!=='width') drag.item.heightScale=clamp(Math.round(drag.heightScale*(1+2*dy/drag.artworkRect.height)),25,300)
    } else {
      const x=clamp(drag.x+100*dx/drag.width,0,100)
      const y=clamp(drag.y+100*dy/drag.height,0,100)
      if(drag.item.kind==='image'){
        const points=(drag.motion??[{ms:drag.item.start,x:drag.item.x,y:drag.item.y}]).filter(point=>point.ms!==drag.ms)
        if(points.length>=120)return
        drag.item.motionPositions=[...points,{...overlayPositionAt({...drag.item,motionPositions:drag.motion},drag.ms),ms:drag.ms,x,y}].sort((a,b)=>a.ms-b.ms)
      } else Object.assign(drag.item,{x,y})
    }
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
      if(drag.item.kind==='image')drag.item.motionPositions=drag.motion
      else Object.assign(drag.item,{x:drag.x,y:drag.y})
      Object.assign(drag.item,{widthScale:drag.widthScale,heightScale:drag.heightScale})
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
  function deselect() {
    if (!selection || !isOpen() || placementDrag || drag) return
    selection=undefined
    renderLane()
    renderPanel()
  }
  document.addEventListener('pointerdown',event=>{
    if (event.target.closest('#overlay-placement button,#timeline-overlays,.timed-overlays-panel :is(button,input,textarea,select,label,summary,.font-menu)')) return
    deselect()
  })
  document.addEventListener('keydown',event=>{if (event.key==='Escape' && !document.querySelector('dialog[open]')) deselect()})
  new ResizeObserver(paint).observe(frame)
  return {renderPanel,renderLane,paint,addImage:asset=>add("image",asset)}
}
