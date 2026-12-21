import { featherControls, featherGradients } from '../shared/layer-artwork.mjs'
import { chromaKeys, effectFilter, layoutIds, layouts, videoEffects, videoLook } from '../shared/video-effects.mjs'
import { clipSlot } from './timeline-clips.mjs'
import {bindChroma, chromaControls, editChroma, changeChromaCount} from './chroma-key.mjs'
import { bindReferenceGrade, decoration, paintCollage } from './video-effects.mjs'
import { gradeIds } from '../shared/long-video-effects.mjs'
import { audioGain } from '../shared/audio-mix.mjs'
import { audioControl, paintAudioControl } from './audio-controls.mjs'
import { backdropAt, isSceneBackdrop, videoBackdropModes, visibleBackdrop } from '../shared/video-backdrops.mjs'

const types = {
  video:{label:'Video clips',singular:'video clip',accept:'.mp4,.mov,.m4v,.webm,.mkv',help:'Place a video over your main footage. Trim it directly on the timeline.'},
  music:{label:'Background music',singular:'music clip',accept:'.mp3,.wav,.m4a,.ogg,.flac',help:'Add a local music track and mix it with the original audio.'},
}
const bound = (value,min,max) => Math.max(min,Math.min(value,max))
const span = clip => clip.end-clip.start
const seconds = ms => (ms/1000).toFixed(2)
const activeAt = (clip,ms) => ms>=clip.start && ms<clip.end
const clipLayouts = new Set(['video-boxed','face-bubble','mobile-phone','motivation-box','cinema-window','polaroid',
  'upper-split','lower-split','floating-card','neon-frame','soft-spotlight','portrait-collage','torn-headline',
  'velvet-portal','film-postcard','aurora-window'])
const screenOptions = [['none','Off'],['chroma-green','Green screen'],['chroma-blue','Blue screen'],['chroma-custom','Custom colors']]

export function setupTimelineMedia({project,video,layer,panel,lanes,api,time,duration,seek,change,open,current,notice,locked,icon,escape,available,suspended,detect}){
  const clips=()=>project()?.document.timelineMedia ?? []
  const currentClip=kind=>clips().find(clip=>clip.kind===kind&&clip.id===selected[kind])
  const selected={}
  const playing=new Map()
  let owner, assets=[], libraryRequest, upload, drag
  const url=()=>'/api/projects/'+project().id+'/assets'
  const assetFor=clip=>assets.find(item=>item.id===clip.assetId)
  const remaining=clip=>(assetFor(clip)?.durationMs ?? clip.sourceStart+span(clip))-clip.sourceStart
  const frame=layer.parentElement
  const under=frame.querySelector('#video-backdrop-under')
  const subject=frame.querySelector('#video-backdrop-subject')
  const placement=document.createElement('div')
  placement.className='insert-placement'
  placement.hidden=true
  placement.innerHTML=['width','height','both'].map(edge=>'<span data-insert-size="'+edge+'"></span>').join('')
  layer.append(placement)
  const canPlace=clip=>!isSceneBackdrop(clip)||clip.backdropMode==='subject'
  const ratioLocked=clip=>clip.lockAspect??clip.backdropMode==='subject'
  function resizeClip(clip, width, height, edge, ratio) {
    const locked=ratioLocked(clip)&&Number.isFinite(ratio)&&ratio>0
    if(locked){
      if(edge==='height')width=height*ratio
      const lower=Math.max(5,5*ratio)
      const upper=Math.min(100,100*ratio)
      width=bound(width,Math.min(lower,upper),upper)
      height=width/ratio
    }
    clip.width=bound(width,5,100)
    clip.height=bound(height,5,100)
  }
  function sourceRatio(clip) {
    const source=playing.get(clip.id)?.media
    return source?.videoWidth&&source.videoHeight
      ? source.videoWidth*project().height/(source.videoHeight*project().width)
      : clip.width/clip.height
  }

  function syncProject() {
    if (owner===project()?.id) return
    owner=project()?.id
    assets=[]
    libraryRequest=undefined
    delete selected.video
    delete selected.music
    for (const entry of playing.values()) dispose(entry)
    playing.clear()
  }
  function loadLibrary() {
    if (!owner || libraryRequest) return
    const projectId=owner
    libraryRequest=api(url()).then(items=>{
      if (owner!==projectId) return
      assets=items
      if (current()==='video'||current()==='music') renderPanel(current())
    }).catch(error=>{if(owner===projectId){libraryRequest=undefined;notice(error.message)}})
  }
  function add(asset, backdropMode) {
    if (clips().length>=24) return notice('A project can have up to 24 timeline media clips.')
    const start=bound(Math.round(time()),0,Math.max(0,project().durationMs-100))
    const end=Math.min(project().durationMs,start+asset.durationMs)
    if (end-start<100) return notice('Move the playhead earlier to add this clip.')
    const clip={id:crypto.randomUUID(),assetId:asset.id,kind:asset.kind,name:asset.name,start,end,sourceStart:0,
      ...(asset.kind==='video'?{x:50,y:50,width:100,height:100,scale:100,fit:'cover',backing:'float',effects:[],volume:backdropMode?0:100,backdropMode}:{volume:25})}
    project().document.timelineMedia=[...clips(),clip]
    selected[asset.kind]=clip.id
    if (current()===asset.kind) seek(start)
    commit()
  }
  function commit() {
    change()
    renderLanes()
    if(current()==='video'||current()==='music') renderPanel(current())
    paint(time())
  }
  function remove(clip) {
    project().document.timelineMedia=clips().filter(item=>item.id!==clip.id)
    if(selected[clip.kind]===clip.id) delete selected[clip.kind]
    commit()
  }

  function soundTabs(kind) {
    return '<div class="media-switch" aria-label="Audio tools"><button type="button" class="button secondary" data-media-view="sfx" aria-pressed="'+(kind==='sfx')+'">Sound effects</button>'+
      '<button type="button" class="button secondary" data-media-view="music" aria-pressed="'+(kind==='music')+'">Background music</button></div>'
  }
  function renderPanel(kind) {
    syncProject()
    const type=types[kind], clip=currentClip(kind), ready=available()&&owner&&project().hasMedia
    if(ready) loadLibrary()
    const library=assets.filter(asset=>asset.kind===kind)
    panel.innerHTML='<div class="timeline-media-panel" data-media-panel="'+kind+'">'+(kind==='music'?soundTabs('music'):'')+
      (ready?'<label class="media-add"><span class="media-add-icon">'+icon(kind==='music'?'audio-lines':'film')+'</span><span><strong>'+
      (upload?'Preparing media…':'Upload '+type.singular)+'</strong><small>'+type.help+'</small></span>'+
      '<input aria-label="Upload '+type.singular+'" data-media-file type="file" accept="'+type.accept+'"'+(upload?' disabled':'')+'></label>':
      '<p class="blank">Open a saved project with a main video to add '+type.label.toLowerCase()+'.</p>')+
      (library.length?'<label class="field">Project uploads<select data-media-library aria-label="Add media from project uploads"><option value="">Choose a file to insert</option>'+
        library.map(asset=>'<option value="'+asset.id+'">'+escape(asset.name)+' · '+seconds(asset.durationMs)+'s</option>').join('')+'</select></label>':'')+
      '<div class="media-selection">'+clips().filter(item=>item.kind===kind).map(item=>
        '<button class="button secondary media-choice" type="button" data-media-select="'+item.id+'" aria-pressed="'+(item===clip)+'">'+
        '<span>'+escape(item.name)+'</span><small>'+seconds(item.start)+'s · '+seconds(span(item))+'s</small></button>').join('')+'</div>'+
      (clip?controls(clip):'')+'</div>'
  }
  const number = (property,label,value,min,max) => '<label>'+label+'<input type="number" step=".01" min="'+min+'" max="'+max+'" data-media-field="'+property+'" value="'+value+'"></label>'
  const range = (property,label,value,min,max) => '<label class="media-range"><span>'+label+'<output>'+Math.round(value)+(property==='rotation'?'°':'%')+'</output></span><input type="range" min="'+min+'" max="'+max+'" data-media-field="'+property+'" value="'+value+'"></label>'
  function controls(clip) {
    const screen = clip.kind==='video' ? clip.effects.findLast(effect=>chromaKeys.has(effect)) ?? 'none' : 'none'
    return '<div class="media-settings"><div class="media-timing">'+number('start','Start (s)',seconds(clip.start),0,seconds(project().durationMs-span(clip)))+
      number('end','End (s)',seconds(clip.end),seconds(clip.start+100),seconds(Math.min(project().durationMs,clip.start+remaining(clip))))+'</div>'+
      audioControl('media',clip.kind==='music'?'Music clip':'Video clip audio',clip,icon,clip.kind==='video'?0:100)+
      (clip.kind==='music'?'':
        '<fieldset class="clip-placement"><legend>Use this clip as</legend>'+videoBackdropModes.map(([id,label])=>
          '<button type="button" class="button secondary" data-clip-placement="'+id+'" aria-pressed="'+((clip.backdropMode??'')===id)+'">'+label+'</button>').join('')+'</fieldset>'+
        (clip.backdropMode==='subject'?'<p class="media-hint">Detect the person to keep them in front of this video.</p><button type="button" class="button secondary" data-clip-detect>Detect person</button>':'')+
        (clip.backdropMode==='overlay'?range('opacity','Clip opacity',clip.opacity??50,0,100):'')+
        '<fieldset class="clip-chroma"><legend>Chroma key</legend><div class="clip-chroma-options">'+
        screenOptions.map(([id,label])=>'<button type="button" class="button secondary" data-clip-chroma="'+id+'" aria-pressed="'+(id===screen)+'">'+
          (id==='none'||id==='chroma-custom'?'':'<span class="clip-chroma-swatch" aria-hidden="true"></span>')+label+'</button>').join('')+
        '</div></fieldset>'+(screen==='chroma-custom'?chromaControls(clip):'')+
        (screen!=='none'?'<label class="field">Video inside keyed area<select data-clip-replacement><option value="">Transparent</option>'+
          assets.filter(asset=>asset.kind==='video').map(asset=>'<option value="'+asset.id+'"'+(asset.id===clip.replacementAssetId?' selected':'')+'>'+escape(asset.name)+'</option>').join('')+
          '</select></label><label class="button secondary timed-upload">'+(upload?'Uploading video…':'Upload replacement video')+
          '<input aria-label="Upload replacement video" data-media-file="replacement" type="file" accept="video/*,.mkv,.m4v"'+(upload?' disabled':'')+'></label>':'')+
        (canPlace(clip)?'<p class="media-hint">Drag the clip in the preview to place it.</p><div class="media-sizes">'+range('width','Width',clip.width,5,100)+
        range('height','Height',clip.height,5,100)+range('scale','Scale',clip.scale,25,200)+range('rotation','Rotation',clip.rotation??0,-180,180)+'</div>'+
        '<label><input type="checkbox" data-clip-aspect'+(ratioLocked(clip)?' checked':'')+'> Lock aspect ratio</label>'+
        '<label>Fit<select data-media-fit><option value="contain"'+(clip.fit==='contain'?' selected':'')+'>Fit whole video</option><option value="cover"'+(clip.fit==='cover'?' selected':'')+'>Fill and crop</option><option value="stretch"'+(clip.fit==='stretch'?' selected':'')+'>Stretch</option></select></label>':'')+
        featherControls(clip.feather,'data-clip-feather')+
        (canPlace(clip)||clip.backdropMode==='card'?range('radius','Corner radius',clip.radius??(clip.backdropMode==='card'?7:0),0,45):'')+
        (!isSceneBackdrop(clip)?'<button type="button" class="button secondary" data-media-fill>Fill preview</button>':'')+
        (clip.effects.includes('color-wash')?'<label>Overlay color<input type="color" data-media-choice="tintColor" value="'+(clip.tintColor||'#ff2618')+'"></label>'+range('tintOpacity','Color opacity',clip.tintOpacity??35,0,100):'')+
        (clip.effects.includes('bottom-vignette')?'<label>Vignette color<input type="color" data-media-choice="vignetteColor" value="'+(clip.vignetteColor||'#10091c')+'"></label>':'')+
        '<details class="media-effect-picker" open><summary>Other clip effects <small>'+clip.effects.filter(id=>!chromaKeys.has(id)).length+' selected</small></summary>'+
        [[layouts.filter(([id])=>clipLayouts.has(id)||clip.effects.includes(id)),'Layout · choose one'],
          [[...videoEffects.filter(([id])=>!chromaKeys.has(id)&&(id!=='breathe'||clip.effects.includes(id))),layouts.find(([id])=>id==='film-grain')],'Video effects']].map(([items,title])=>'<h4>'+title+'</h4><div class="media-effects">'+items.map(([id,label])=>
          '<button type="button" data-media-effect="'+id+'" aria-pressed="'+clip.effects.includes(id)+'">'+label+'</button>').join('')+
          '</div>').join('')+'</details>')+
      '<button type="button" class="button secondary" data-media-remove="'+clip.id+'">'+icon('trash-2')+' Remove from timeline</button></div>'
  }

  panel.addEventListener('change',async event=>{
    const target=event.target, kind=target.closest('[data-media-panel]')?.dataset.mediaPanel
    if (!kind || locked()) return
    if(target.matches('[data-clip-replacement]')) {
      const clip=currentClip('video')
      if (clip) {clip.replacementAssetId=target.value||undefined;commit()}
      return
    }
    if (target.matches('[data-media-file]')) {
      const replacementClip=target.dataset.mediaFile==='replacement'?currentClip('video'):undefined
      const file=target.files[0]
      if (!file || upload) return
      if (file.size>150*1024*1024) return notice('Choose a media file under 150 MB.')
      const projectId=owner
      const form=new FormData()
      form.append('asset',file)
      upload=true
      renderPanel(kind)
      try {
        const asset=await api(url()+'/'+kind,'POST',form)
        if (owner!==projectId) return
        assets=[asset,...assets.filter(item=>item.id!==asset.id)]
        if(replacementClip){
          if(clips().includes(replacementClip)){replacementClip.replacementAssetId=asset.id;commit()}
        }else add(asset)
      } catch(error){ notice(error.message) }
      finally {upload=false;if(current()===kind)renderPanel(kind)}
      return
    }
    if(target.matches('[data-media-library]')) {
      const asset=assets.find(item=>item.id===target.value)
      if(asset)add(asset)
      return
    }
    const clip=currentClip(kind)
    if (!clip) return
    if (target.dataset.audioVolume==='media') return
    if(target.dataset.clipFeather) return
    if(target.hasAttribute('data-clip-aspect')){
      clip.lockAspect=target.checked
      if(clip.lockAspect)resizeClip(clip,clip.width,clip.height,'width',sourceRatio(clip))
    } else if(target.matches('[data-media-fit]')) clip.fit=target.value
    else if(target.dataset.mediaChoice==='backdropMode'){
      clip.backdropMode=target.value||undefined
    }
    else if(target.dataset.mediaChoice) clip[target.dataset.mediaChoice]=target.value
    else {
      const key=target.dataset.mediaField, value=target.valueAsNumber
      if(!key || !Number.isFinite(value)){if(key)renderPanel(kind);return}
      if (key==='start') {
        const start=bound(Math.round(value*1000),0,project().durationMs-span(clip))
        clip.end=start+span(clip)
        clip.start=start
      } else if(key==='end') clip.end=bound(Math.round(value*1000),clip.start+100,Math.min(project().durationMs,clip.start+remaining(clip)))
      else clip[key]=value
    }
    if (!activeAt(clip,time())) seek(clip.start)
    commit()
  })
  panel.addEventListener('input',event=>{
    const target=event.target
    const kind=target.closest('[data-media-panel]')?.dataset.mediaPanel
    if(!kind || locked()) return
    const clip=currentClip(kind)
    if(!clip)return
    if(clip.kind==='video' && editChroma(target,clip)){change();paint(time());return}
    if(target.dataset.clipFeather){
      clip.feather={distance:20,intensity:0,...clip.feather,[target.dataset.clipFeather]:target.type==='checkbox'?target.checked:target.type==='color'?target.value:target.valueAsNumber}
      change()
      paint(time())
      return
    }
    if(target.type!=='range')return
    if(target.dataset.audioVolume==='media'){
      clip.volume=target.valueAsNumber
      paintAudioControl(target)
      change({audioOnly:true})
      paint(time())
      return
    }
    if(!target.dataset.mediaField)return
    const field=target.dataset.mediaField
    if(field==='width'||field==='height'){
      resizeClip(clip,field==='width'?target.valueAsNumber:clip.width,field==='height'?target.valueAsNumber:clip.height,field,sourceRatio(clip))
      for(const key of ['width','height']){
        const input=panel.querySelector('[data-media-field="'+key+'"]')
        if(input!==target)input.value=clip[key]
        input.parentElement.querySelector('output').textContent=Math.round(clip[key])+'%'
      }
    } else {
      clip[field]=target.valueAsNumber
      target.parentElement.querySelector('output').textContent=target.value+(field==='rotation'?'°':'%')
    }
    paint(time())
  })
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if(!button || locked()) return
    if(button.dataset.mediaView) return open(button.dataset.mediaView)
    if(button.dataset.audioMute==='media'){
      const kind=button.closest('[data-media-panel]')?.dataset.mediaPanel
      const item=currentClip(kind)
      if(!item)return
      item.muted=!item.muted
      change({audioOnly:true})
      paint(time())
      renderPanel(kind)
      panel.querySelector('[data-audio-mute="media"]')?.focus({preventScroll:true})
      return
    }
    const clip=clips().find(item=>item.id===(button.dataset.mediaSelect??button.dataset.mediaRemove))
    if(button.dataset.mediaSelect && clip) return select(clip)
    if(button.dataset.mediaRemove && clip) return remove(clip)
    const chosen=currentClip('video')
    if(!chosen || current()!=='video') return
    if(button.hasAttribute('data-clip-detect'))return detect()
    if(button.hasAttribute('data-clip-placement')){
      chosen.backdropMode=button.dataset.clipPlacement||undefined
      if(chosen.backdropMode==='overlay'&&chosen.opacity==null)chosen.opacity=50
      chosen.backing='float'
      if(chosen.backdropMode==='subject'){
        chosen.fit='contain'
        chosen.lockAspect=true
        resizeClip(chosen,chosen.width,chosen.height,'width',sourceRatio(chosen))
      }
      if(!activeAt(chosen,time()))seek(chosen.start)
      return commit()
    }
    if(chosen.effects.includes('chroma-custom') && changeChromaCount(button,chosen))return commit()
    if(button.hasAttribute('data-media-fill')) Object.assign(chosen,{x:50,y:50,width:100,height:100,scale:100,fit:'cover'})
    else if(button.dataset.clipChroma) {
      const key=button.dataset.clipChroma
      chosen.effects=chosen.effects.filter(effect=>!chromaKeys.has(effect))
      if(chromaKeys.has(key))chosen.effects.push(key)
      if(key==='chroma-custom'&&!chosen.chromaColors?.length)chosen.chromaColors=[{color:'#00ff00',tolerance:20,softness:18}]
      if(!activeAt(chosen,time()))seek(chosen.start+Math.floor(span(chosen)/2))
      commit()
      panel.querySelector('[data-clip-chroma][aria-pressed="true"]')?.focus({preventScroll:true})
      return
    }
    else if(button.dataset.mediaEffect) {
      const effect=button.dataset.mediaEffect
      if (chosen.effects.includes(effect)) chosen.effects=chosen.effects.filter(item=>item!==effect)
      else {
        if (layoutIds.has(effect)&&effect!=='film-grain') chosen.effects=chosen.effects.filter(item=>!layoutIds.has(item)||item==='film-grain')
        if(gradeIds.has(effect))chosen.effects=chosen.effects.filter(item=>!gradeIds.has(item))
        chosen.effects.push(effect)
      }
      if (video.paused) seek(chosen.start+Math.floor(span(chosen)/2))
    } else return
    commit()
    if(button.dataset.mediaEffect) panel.querySelector('[data-media-effect="'+button.dataset.mediaEffect+'"]')?.focus({preventScroll:true})
  })
  function select(clip) {
    selected[clip.kind]=clip.id
    open(clip.kind)
    seek(clip.start)
    renderLanes()
  }
  function renderLanes() {
    syncProject()
    for(const [kind,lane] of Object.entries(lanes)) {
      const rows=[], total=duration()
      lane.innerHTML=clips().filter(clip=>clip.kind===kind).sort((a,b)=>a.start-b.start).map(clip=>{
        let row=rows.findIndex(end=>end<=clip.start)
        if(row<0)row=rows.length
        rows[row]=clip.end
        const active=selected[kind]===clip.id
        const name=escape(clip.name)
        return clipSlot('top:'+(5+25*row)+'px;left:'+clip.start*100/total+'%;width:'+span(clip)*100/total+'%',
          '<button type="button" class="timed-overlay-clip media-timeline-clip" data-media-clip="'+clip.id+'" aria-pressed="'+active+'" title="'+name+'"><span class="effect-handle start" data-media-edge="start"></span><span class="overlay-clip-label">'+name+'</span><span class="effect-handle end" data-media-edge="end"></span></button>',
          'data-remove-media="'+clip.id+'"','Remove '+types[kind].singular)
      }).join('')
      lane.closest('.timeline').style.setProperty('--media-'+kind+'-height',Math.max(34,10+25*rows.length)+'px')
    }
  }
  for(const lane of Object.values(lanes)){
    lane.addEventListener('pointerdown',event=>{
      if(locked() || event.button!==0)return
      const button=event.target.closest('[data-media-clip]')
      const clip=clips().find(item=>item.id===button?.dataset.mediaClip)
      if(!clip)return
      drag={pointer:event.pointerId,clientX:event.clientX,clip,edge:event.target.dataset.mediaEdge,
        start:clip.start,end:clip.end,sourceStart:clip.sourceStart,slot:button.parentElement,owner}
      loadLibrary()
      lane.setPointerCapture(event.pointerId)
    })
    lane.addEventListener('pointermove',event=>{
      if(drag?.pointer!==event.pointerId || drag.owner!==owner || !lane.clientWidth)return
      const dx=event.clientX-drag.clientX
      if(!drag.moved && Math.abs(dx)<3)return
      drag.moved=true
      const newMs=Math.round(dx*duration()/lane.clientWidth)
      const {clip,start,end,sourceStart,edge}=drag
      const mediaEnd=assetFor(clip)?.durationMs ?? sourceStart+end-start
      if(edge==='start'){
        clip.start=bound(start+newMs,Math.max(0,start-sourceStart),end-100)
        clip.sourceStart=sourceStart+clip.start-start
      } else if(edge==='end')clip.end=bound(end+newMs,start+100,Math.min(project().durationMs,start+mediaEnd-sourceStart))
      else {
        clip.start=bound(start+newMs,0,project().durationMs-(end-start))
        clip.end=clip.start+end-start
      }
      drag.slot.style.left=clip.start*100/duration()+'%'
      drag.slot.style.width=span(clip)*100/duration()+'%'
      paint(time())
    })
    const finish=event=>{
      if(drag?.pointer!==event.pointerId)return
      const action=drag
      drag=undefined
      if(action.owner!==owner)return
      const {clip,start,end,sourceStart}=action
      if (event.type!=='pointerup') {Object.assign(clip,{start,end,sourceStart});renderLanes();paint(time());return}
      selected[clip.kind]=clip.id
      if(action.moved)change()
      select(clip)
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])lane.addEventListener(name,finish)
    lane.addEventListener('click',event=>{
      if(locked())return
      const id=event.target.closest('[data-remove-media]')?.dataset.removeMedia
      const clip=clips().find(item=>item.id===(id??event.target.closest('[data-media-clip]')?.dataset.mediaClip))
      if(id&&clip) remove(clip)
      else if(clip&&event.detail===0)select(clip)
    })
  }

  function dispose(entry){
    for(const player of [entry.media,entry.replacement].filter(Boolean)){
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
    entry.box?.remove()
  }
  function createPlayer(clip){
    const media=document.createElement(clip.kind==='video'?'video':'audio')
    media.preload='auto'
    media.playsInline=true
    media.src=url()+'/'+clip.assetId
    const entry={media}
    if(clip.kind==='video'){
      const box=document.createElement('div')
      box.className='insert-video'
      box.dataset.insertClip=clip.id
      box.innerHTML='<div class="video-viewport"></div><div class="video-treatment"><span class="effect-tint"></span><span class="effect-wash"></span><span class="effect-grain"></span><span class="effect-bar top"></span><span class="effect-bar bottom"></span></div><div class="layout-decor"></div>'
      const [viewport,treatment,decor]=box.children
      viewport.append(media)
      const feather=document.createElement('span')
      feather.className='insert-feather-tint'
      box.append(feather)
      entry.feather=feather
      layer.append(box)
      const gradeId='insert-grade-'+clip.id
      const chromaId='insert-key-'+clip.id
      Object.assign(entry,{box,viewport,treatment,decor,gradeId,chromaId,paintChroma:bindChroma(box,chromaId),paintGrade:bindReferenceGrade(box,gradeId)})
    }
    media.addEventListener('loadeddata',()=>paint(time()),{once:true})
    playing.set(clip.id,entry)
    return entry
  }
  function paint(ms){
    syncProject()
    if(suspended())return pause()
    const entries=clips()
    placement.hidden=true
    const backdrop=backdropAt(entries,ms)
    const active=entries.filter(clip=>activeAt(clip,ms)&&visibleBackdrop(clip,entries,ms))
    for(const [id,entry] of playing){
      const item=entries.find(clip=>clip.id===id)
      if(!item||ms<item.start-5000||ms>item.end+5000){dispose(entry);playing.delete(id);continue}
      if(!active.some(clip=>clip.id===id)){
        entry.media.pause()
        entry.replacement?.pause()
        if(entry.box)entry.box.hidden=true
      }
    }
    const shouldPlay=!video.paused&&!video.ended&&!video.seeking&&video.readyState>=3
    for(const [index,clip] of active.entries()){
      const entry=playing.get(clip.id)??createPlayer(clip)
      const media=entry.media
      const elapsed=ms-clip.start
      const clock=(clip.sourceStart+elapsed)/1000
      if(media.readyState && Math.abs(media.currentTime-clock)>(shouldPlay?.13:.016))media.currentTime=clock
      media.playbackRate=video.playbackRate
      const mix=project().document.audioMix
      const gain=audioGain(clip,clip.kind==='video'?0:100)*audioGain(mix?.[clip.kind])*audioGain(mix?.master)
      media.volume=gain
      media.muted=gain===0
      if(shouldPlay && media.paused)void media.play().catch(()=>{})
      if(!shouldPlay && !media.paused)media.pause()
      if(clip.kind==='video')paintVideo(entry,clip,elapsed,index,shouldPlay)
    }
    const backdropReady=backdrop && playing.get(backdrop.id)?.media.readyState>=2
    frame.dataset.videoBackdrop=backdropReady?backdrop.backdropMode:''
    frame.style.setProperty('--backdrop-radius',(backdrop?.radius??7)+'%')
  }
  function paintVideo(entry,clip,elapsed,index,shouldPlay){
    const {box,viewport,media,treatment,decor}=entry
    const scene=isSceneBackdrop(clip)
    const fixed=scene&&clip.backdropMode!=='subject'
    const host=clip.backdropMode==='subject'?subject:scene?under:layer
    box.style.opacity=clip.backdropMode==='overlay'?(clip.opacity??50)/100:1
    if(box.parentElement!==host)host.append(box)
    box.hidden=Boolean(scene && media.readyState<2)
    box.style.zIndex=index
    box.style.left=(fixed?50:clip.x)+'%'
    box.style.top=(fixed?50:clip.y)+'%'
    box.style.width=(fixed?100:clip.width*clip.scale/100)+'%'
    box.style.height=(fixed?100:clip.height*clip.scale/100)+'%'
    box.style.borderRadius=fixed?'0':(clip.radius??0)+'%'
    box.style.rotate=(fixed?0:clip.rotation??0)+'deg'
    const feather=clip.feather
    const edges=featherGradients(feather)
    box.style.maskImage=edges.map(({direction})=>'linear-gradient('+direction+',rgba(0,0,0,'+(1-feather.intensity/100)+'),black '+feather.distance+'%)').join(',')
    box.style.maskComposite='intersect'
    entry.feather.style.backgroundImage=edges.map(({direction})=>'linear-gradient('+direction+','+(feather.color??'#000000')+Math.round(feather.intensity*2.55).toString(16).padStart(2,'0')+',transparent '+feather.distance+'%)').join(',')
    if(canPlace(clip)&&selected.video===clip.id&&current()==='video'&&video.paused){
      placement.hidden=false
      placement.dataset.insertClip=clip.id
      for(const property of ['left','top','width','height','rotate'])placement.style[property]=box.style[property]
    }
    const look=videoLook(clip.effects.map(type=>({type,start:0,end:span(clip),vignetteColor:clip.vignetteColor,tintColor:clip.tintColor,tintOpacity:clip.tintOpacity,chromaColors:clip.chromaColors})), elapsed,box.clientWidth,box.clientHeight)
    box.style.background=clip.backing==='color'?(clip.backingColor||'#181520'):clip.backing==='layout'?look.background:'transparent'
    Object.assign(viewport.style,look.viewport)
    viewport.style.background=clip.backing==='color'?(clip.backingColor||'#181520'):'transparent'
    paintReplacement(entry,look.chroma&&clip.replacementAssetId,elapsed,shouldPlay)
    entry.paintGrade(look)
    entry.paintChroma(look.chroma==='custom'?look.chromaColors:[])
    Object.assign(media.style,look.media,{filter:effectFilter(look,'preview-chroma',entry.gradeId,entry.chromaId),objectFit:look.layout?'cover':clip.fit==='stretch'?'fill':clip.fit})
    // Effects are clipped to the visible video window when the insert floats.
    const float=!clip.backing || clip.backing==='float'
    Object.assign(treatment.style,float?{...look.viewport,boxShadow:'none'}:{left:'0',top:'0',width:'100%',height:'100%',borderRadius:'0',boxShadow:'none',transform:'none'})
    const [tint,wash,grain]=treatment.children
    wash.style.background=look.wash
    wash.style.opacity=look.washOpacity
    tint.style.background=look.overlay
    tint.style.opacity=look.opacity
    treatment.style.setProperty('--bottom-vignette',look.bottom)
    treatment.style.setProperty('--vignette-color',look.bottomColor)
    grain.hidden=!look.grain
    if(look.grain)Object.assign(grain.style,look.grain)
    treatment.style.setProperty('--effect-bar',look.bars*100+'%')
    const kind=look.decor?.kind
    if(kind!==entry.decorKind){
      decor.innerHTML=kind?decoration(kind,'insert-'+clip.id):''
      entry.decorKind=kind
    }
    decor.style.opacity=look.decor?.opacity??0
    if(kind==='collage')paintCollage(decor.firstElementChild,media)
  }
  function paintReplacement(entry,id,elapsed,shouldPlay){
    if(!id){
      if(entry.replacement){entry.replacement.pause();entry.replacement.hidden=true}
      return
    }
    if(!entry.replacement){
      const replacement=document.createElement('video')
      replacement.className='insert-replacement-video'
      replacement.muted=true
      replacement.loop=true
      replacement.playsInline=true
      replacement.hidden=true
      for(const event of ['loadeddata','seeked'])replacement.addEventListener(event,()=>paint(time()))
      entry.viewport.prepend(replacement)
      entry.replacement=replacement
    }
    const player=entry.replacement
    const src=url()+'/'+id
    if(player.getAttribute('src')!==src)player.src=src
    const ready=player.readyState>=2&&Number.isFinite(player.duration)&&player.duration>0
    player.hidden=!ready
    if(!ready)return
    const clock=(elapsed/1000)%player.duration
    if(Math.abs(player.currentTime-clock)>(shouldPlay?.13:.016))player.currentTime=clock
    player.playbackRate=video.playbackRate
    if(shouldPlay&&player.paused)void player.play().catch(()=>{})
    if(!shouldPlay&&!player.paused)player.pause()
  }
  let placing
  layer.addEventListener('pointerdown',event=>{
    if(event.button!==0 || current()!=='video' || locked())return
    const clip=clips().find(item=>item.id===event.target.closest('.insert-placement')?.dataset.insertClip)
    if(!clip)return
    placing={id:event.pointerId,clip,startX:event.clientX,startY:event.clientY,x:clip.x,y:clip.y,
      width:clip.width,height:clip.height,resize:event.target.dataset.insertSize,ratio:sourceRatio(clip),owner}
    layer.setPointerCapture(event.pointerId)
  })
  layer.addEventListener('pointermove',event=>{
    if(placing?.id!==event.pointerId || placing.owner!==owner)return
    const rect=layer.getBoundingClientRect()
    const dx=100*(event.clientX-placing.startX)/rect.width
    const dy=100*(event.clientY-placing.startY)/rect.height
    if(placing.resize){
      const {clip,width,height,resize,ratio}=placing
      const newWidth=resize==='height'?width:width+dx*200/clip.scale
      const newHeight=resize==='width'?height:height+dy*200/clip.scale
      const axis=resize==='both'&&Math.abs(dy/height)>Math.abs(dx/width)?'height':resize
      resizeClip(clip,newWidth,newHeight,axis,ratio)
    } else {
      placing.clip.x=bound(placing.x+dx,0,100)
      placing.clip.y=bound(placing.y+dy,0,100)
    }
    paint(time())
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])layer.addEventListener(name,event=>{
    if(placing?.id!==event.pointerId)return
    const action=placing
    placing=undefined
    if(action.owner!==owner)return
    if(event.type==='pointerup')commit()
    else {Object.assign(action.clip,{x:action.x,y:action.y,width:action.width,height:action.height});paint(time())}
  })
  for(const name of ['volumechange','waiting','seeking','seeked','ended','emptied'])video.addEventListener(name,()=>{
    if(name==='waiting'||name==='emptied'||name==='ended'){
      for(const entry of playing.values()){entry.media.pause();entry.replacement?.pause()}
    } else if(project())paint(time())
  })
  function pause(){
    for(const entry of playing.values()){entry.media.pause();entry.replacement?.pause()}
  }
  return {renderLanes,renderPanel,paint,soundTabs,pause}
}
