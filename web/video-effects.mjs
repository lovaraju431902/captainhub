import {backgroundEffects,activeBackgroundEffects,isBackgroundEffect,isBackgroundBlur,backgroundBlurStrength} from '../shared/background-effects.mjs'
import {reelTransitions,reelTransitionFor,activeReelTransition} from '../shared/reel-transitions.mjs'
import {soundPresets} from '../shared/caption-sounds.mjs'
import { chromaFilters, chromaKeys, effectEnter, effectExit, effectFilter, collageTiles, layouts, layoutIds, shortVideoEffects, videoEffects, videoLook } from '../shared/video-effects.mjs'
import {bindChroma, chromaControls, editChroma, changeChromaCount} from './chroma-key.mjs'
import { gradeIds, longEffectGroups, longEffectIds } from '../shared/long-video-effects.mjs'
import { textBackgroundArtwork } from '../shared/overlay-styles.mjs'
import { clipSlot } from './timeline-clips.mjs'
import { referenceGrade, referenceGradeFilter } from '../shared/reference-grades.mjs'

const labels = new Map([...layouts, ...videoEffects])
const bound = (n,min,max) => Math.max(min,Math.min(max,n))
export function bindReferenceGrade(host,id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('width','0')
  svg.setAttribute('height','0')
  svg.setAttribute('aria-hidden','true')
  svg.style.position='absolute'
  host.append(svg)
  let current
  return look=>{
    const amount=Math.round(look.gradeAmount*100)/100
    const next=look.referenceGrade+':'+amount
    if(next===current)return
    current=next
    svg.innerHTML=referenceGradeFilter(id,look.referenceGrade,amount)
  }
}
export const decoration = (kind,serial,index) => {
  if (kind==='quote') return '<span class="layout-quote-mark"></span>'
  if (kind==='torn') return '<svg class="layout-torn-strip" viewBox="0 0 120 28" preserveAspectRatio="none">'+
    textBackgroundArtwork('red-tear',serial,0,3,120,22)+'</svg>'
  if (index===undefined) return '<canvas class="layout-collage" width="288" height="212"></canvas>'
  return '<span class="layout-collage layout-card-collage">'+Array.from({length:3},(_,tile)=>
    '<img src="/editor-portraits/'+((index+tile+1)%6)+'.webp" alt="" loading="lazy">').join('')+'</span>'
}
export function paintCollage(canvas, video) {
  if (video.readyState<2 || !video.videoWidth || !video.videoHeight) return
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#07070b'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  for (const [x,y,w,h,ax,ay,zoom] of collageTiles) {
    const scale=Math.max(w/video.videoWidth,h/video.videoHeight)*zoom
    const sw=w/scale, sh=h/scale
    ctx.drawImage(video,(video.videoWidth-sw)*ax,(video.videoHeight-sh)*ay,sw,sh,x,y,w,h)
  }
}
export function setupVideoEffects({ project, time, duration, seek, change, repaint, openPanel, locked, api, notice, original }) {
  const panel = document.getElementById('inspector-content')
  const timeline = document.getElementById('timeline-effects')
  const frame = document.getElementById('frame')
  const video = document.getElementById('video')
  const source = document.getElementById('video-viewport')
  const foreground = document.getElementById('foreground-viewport')
  const subject = document.getElementById('foreground-video')
  const backgroundTint=document.createElement('div')
  Object.assign(backgroundTint.style,{position:'absolute',inset:'0',pointerEvents:'none'})
  source.append(backgroundTint)
  const blurSvg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  blurSvg.setAttribute('width','0')
  blurSvg.setAttribute('height','0')
  blurSvg.style.position='absolute'
  blurSvg.innerHTML='<filter id="background-directional-blur"><feGaussianBlur stdDeviation="0 0"/></filter>'
  frame.append(blurSvg)
  const directional=blurSvg.querySelector('feGaussianBlur')
  function backgroundPreview(clips,ms){
    const ready=!original()&&!subject.hidden
    const pending=ready?activeBackgroundEffects(clips,ms):[]
    const filters=[]
    backgroundTint.style.background=''
    backgroundTint.style.mixBlendMode='normal'
    backgroundTint.style.opacity='0'
    for(const clip of pending){
      const blur=backgroundBlurStrength(clip)*Math.min(frame.clientWidth,frame.clientHeight)/540
      if(clip.type==='bg-soft-blur')filters.push('blur('+blur+'px)')
      if(clip.type==='bg-box-blur')filters.push('blur('+blur*.65+'px) saturate(.85)')
      if(clip.type==='bg-motion-blur'){
        directional.setAttribute('stdDeviation',blur+' 0')
        filters.push('url(#background-directional-blur)')
      }
      if(clip.type==='bg-vintage')filters.push('sepia(.8) saturate(.65) contrast(1.12)')
      if(clip.type==='bg-rainbow')filters.push('hue-rotate('+((ms-clip.start)*.09)+'deg) saturate(1.7)')
      if(clip.type==='bg-grain'||clip.type==='bg-color'){
        backgroundTint.style.background=clip.type==='bg-grain'?'url(/film-grain.png)':(clip.tintColor??'#8058dc')
        backgroundTint.style.mixBlendMode=clip.type==='bg-grain'?'soft-light':'normal'
        backgroundTint.style.opacity=clip.type==='bg-grain'?'.55':'.38'
      }
    }
    return filters.join(' ')
  }

  const treatment = document.getElementById('video-treatment')
  const tint = treatment.querySelector('.effect-tint')
  const grain = treatment.querySelector('.effect-grain')
  const wash = treatment.querySelector('.effect-wash')
  const decor = document.getElementById('layout-decor')
  const filters=document.createElementNS('http://www.w3.org/2000/svg','svg')
  filters.setAttribute('width','0')
  filters.setAttribute('height','0')
  filters.style.position='absolute'
  filters.innerHTML=chromaFilters('preview-chroma')
  frame.append(filters)
  const paintGrade=bindReferenceGrade(frame,'preview-reference-grade')
  const paintChroma=bindChroma(frame,'preview-main-key')
  const bubbleHandle=document.createElement('button')
  bubbleHandle.type='button'
  bubbleHandle.className='bubble-handle'
  bubbleHandle.textContent='✥'
  bubbleHandle.setAttribute('aria-label','Move layout box')
  bubbleHandle.hidden=true
  frame.append(bubbleHandle)
  let bubbleDrag, previousDecor, collageFrame
  video.addEventListener('seeked',()=>{
    collageFrame=undefined
    if (previousDecor==='collage' && !decor.hidden) paintCollage(decor.firstElementChild,video)
  })
  const backingVideo=document.createElement('video')
  backingVideo.className='layout-backing-video'
  backingVideo.loop=true
  backingVideo.muted=true
  backingVideo.playsInline=true
  backingVideo.preload='auto'
  backingVideo.hidden=true
  frame.prepend(backingVideo)
  const transitionVideo=document.createElement('video')
  transitionVideo.muted=true
  transitionVideo.playsInline=true
  transitionVideo.hidden=true
  transitionVideo.setAttribute('aria-hidden','true')
  Object.assign(transitionVideo.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'cover',mixBlendMode:'screen',pointerEvents:'none',zIndex:'2'})
  frame.append(transitionVideo)
  for(const event of ['pause','waiting','seeking','ended','emptied'])video.addEventListener(event,()=>transitionVideo.pause())
  function paintTransition(clips,ms){
    const active=original()?null:activeReelTransition(clips,ms)
    if(!active){transitionVideo.hidden=true;transitionVideo.pause();return}
    const {clip,preset}=active
    const src='/reel-transitions/'+encodeURIComponent(preset[2])
    if(transitionVideo.getAttribute('src')!==src)transitionVideo.src=src
    transitionVideo.hidden=transitionVideo.readyState<2
    if(transitionVideo.hidden)return
    const rate=preset[3]/(clip.end-clip.start)
    const target=(ms-clip.start)*rate/1000
    if(Math.abs(transitionVideo.currentTime-target)>(video.paused?.025:.08))transitionVideo.currentTime=target
    if(rate>=.0625&&rate<=8&&!video.paused&&!video.seeking){
      transitionVideo.playbackRate=rate
      if(transitionVideo.paused)void transitionVideo.play().catch(()=>{})
    } else transitionVideo.pause()
  }
  transitionVideo.addEventListener('loadeddata',()=>paint(time()))
  let library=[], assetRequest, libraryOwner, uploading=false
  let selectedId
  let drag
  let painted = false
  let category = 'quick'
  const categories = [['quick','Layouts & effects'],['flash','MP4 Transitions'],['background','Background only'],['long','Long effects']]
  const entries = () => project()?.document.videoEffects || []
  const selected = () => entries().find(item => item.id === selectedId)
  const isLayout = item => item && layoutIds.has(item.type) && item.type!=='film-grain'
  const acceptsBacking = item => item && (isLayout(item) || chromaKeys.has(item.type))
  const assetUrl = id => '/api/projects/'+id+'/assets'
  function loadLibrary(){
    const owner=project()?.id
    if(libraryOwner!==owner){libraryOwner=owner;library=[];assetRequest=undefined}
    if(!owner||assetRequest)return
    assetRequest=api(assetUrl(owner)).then(items=>{
      if(libraryOwner!==owner)return
      library=items.filter(asset=>asset.kind==='video')
      if(panel.querySelector('.video-effects-panel')&&acceptsBacking(selected()))renderPanel()
    }).catch(()=>{if(libraryOwner===owner)assetRequest=undefined})
  }
  backingVideo.addEventListener('loadeddata',()=>paint(time()))
  for(const name of ['pause','waiting','seeking','ended','emptied'])video.addEventListener(name,()=>backingVideo.pause())
  function paintBacking(item,ms){
    const src=item?.backgroundAssetId&&project()?.id?assetUrl(project().id)+'/'+item.backgroundAssetId:''
    if(!src||original()){
      backingVideo.pause()
      backingVideo.hidden=true
      return
    }
    if(backingVideo.getAttribute('src')!==src)backingVideo.src=src
    const ready=backingVideo.readyState>=2&&Number.isFinite(backingVideo.duration)&&backingVideo.duration>0
    backingVideo.hidden=!ready
    if(!ready)return
    const clock=((ms-item.start)/1000)%backingVideo.duration
    if(Math.abs(backingVideo.currentTime-clock)>(video.paused?.035:.15))backingVideo.currentTime=clock
    backingVideo.playbackRate=video.playbackRate
    if(video.paused||video.seeking||video.readyState<3)backingVideo.pause()
    else if(backingVideo.paused)void backingVideo.play().catch(()=>{})
  }
  const place = (node, clip) => {
    node.parentElement.style.left = clip.start / duration() * 100 + '%'
    node.parentElement.style.width = (clip.end - clip.start) / duration() * 100 + '%'
  }
  function renderLane() {
    const rowEnds = []
    const clips = [...entries()].sort((a,b)=>a.start-b.start || b.end-a.end)
    timeline.replaceChildren(...clips.map(clip => {
      const available = rowEnds.findIndex(end=>end<=clip.start)
      const row = available<0 ? rowEnds.length : available
      rowEnds[row]=clip.end
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'effect-clip' + (layoutIds.has(clip.type) ? ' layout-clip' : '')
      node.dataset.effectClip = clip.id
      node.textContent = labels.get(clip.type)
      node.toggleAttribute('data-active', clip.id === selectedId)
      node.title = labels.get(clip.type) + ' · ' + (clip.start/1000).toFixed(2) + '–' + (clip.end/1000).toFixed(2) + 's'
      for (const side of reelTransitionFor(clip.type)?[]:['start','end']) {
        const handle = document.createElement('span')
        handle.dataset.trim = side
        handle.className = 'effect-handle ' + side
        handle.setAttribute('aria-hidden','true')
        node.append(handle)
      }
      const slot=document.createElement('template')
      slot.innerHTML=clipSlot('top:'+(5+29*row)+'px;','', 'data-delete-effect-clip="'+clip.id+'"','Delete effect')
      const wrapper=slot.content.firstElementChild
      wrapper.prepend(node)
      place(node,clip)
      return wrapper
    }))
    timeline.closest('.timeline').style.setProperty('--effect-lane-height',(34+29*Math.max(0,rowEnds.length-1))+'px')
  }
  function renderPanel() {
    const cards = (items, offset = 0) => items.map(([id,label], index) => {
      const look = videoLook([{type:id,start:0,end:1000}],500,68,96)
      const box = look.viewport
      const grade=referenceGrade(id)
      const gradeId='thumbnail-'+id
      return '<button type="button" class="video-effect-card" data-add-effect="' + id + '"><span class="effect-art" style="background:' + look.background + '">' +
        '<span class="effect-card-frame" style="left:' + box.left + ';top:' + box.top + ';width:' + box.width + ';height:' + box.height + ';border-radius:' + box.borderRadius + ';box-shadow:' + box.boxShadow + ';transform:' + box.transform + '">' +
        (grade ? '<svg width="0" height="0" aria-hidden="true" style="position:absolute">'+referenceGradeFilter(gradeId,id)+'</svg>' : '')+
        '<img src="/editor-portraits/' + ((index + offset) % 6) + '.webp" alt="" loading="lazy" style="transform:' + look.media.transform + ';filter:' + effectFilter(look,'preview-chroma',gradeId) + ';object-position:' + look.media.objectPosition + '"></span>' +
        (look.overlay ? '<span class="effect-art-tint" style="background:' + look.overlay + ';opacity:' + look.opacity + '"></span>' : '') +
        (look.bottom ? '<span class="effect-bottom" style="opacity:' + look.bottom + '"></span>' : '') +
        (look.grain ? '<span class="effect-grain" style="opacity:' + look.grain.opacity + ';background-size:' + look.grain.backgroundSize + '"></span>' : '') +
        (look.bars ? '<span class="effect-art-bars" style="--bar:' + look.bars * 100 + '%"></span>' : '') +
        (look.decor ? decoration(look.decor.kind,'effect-card-'+id,index) : '') + '</span><span>' + label + '</span></button>'
    }).join('')
    const item = selected()
    if(acceptsBacking(item))loadLibrary()
    const recipe=referenceGrade(item?.type)
    const tabs = categories.map(([key,name])=>'<button class="button secondary" type="button" data-effect-category="'+key+'" aria-pressed="'+(category===key)+'">'+name+'</button>').join('')
    const groups = category==='long'
      ? '<p>Grades apply to the full video. Film and nature looks start at the playhead for up to 15 seconds.</p>'+
        longEffectGroups.map(({label,items})=>'<h3>'+label+'</h3><div class="video-effect-grid">'+cards(items)+'</div>').join('')
      : category==='background' ? '<p>Detect the foreground to keep the person in their original colors.</p><div class="video-effect-grid">'+cards(backgroundEffects)+'</div>' : category==='flash' ? '<div class="video-effect-grid">'+cards(reelTransitions.map(([id,label])=>[id,label]),.6)+'</div>' :
        '<h3>Layouts</h3><div class="video-effect-grid">'+cards(layouts.filter(([id])=>id!=='torn-headline'&&id!=='film-grain'))+
        '</div><h3>Short video effects</h3><div class="video-effect-grid">'+cards([...shortVideoEffects.filter(([id])=>!id.includes('flash')),layouts.find(([id])=>id==='film-grain')],2)+'</div>'
    panel.innerHTML = '<div class="video-effects-panel"><div class="effect-shortcuts"><button type="button" class="button secondary" data-main-key>Remove green screen</button><button type="button" class="button secondary" data-add-effect="color-wash">Color overlay</button></div><div class="effect-category" role="group" aria-label="Effect duration">'+tabs+'</div>' +
      (item ? '<div class="selected-effect"><strong>' + labels.get(item.type) + '</strong><label>Start (s)<input min="0" step=".01" type="number" data-effect-time="start" value="' +
      item.start / 1000 + '"></label>'+(reelTransitionFor(item.type)?'<span>Fixed duration · '+reelTransitionFor(item.type)[3]/1000+' s</span>':
        '<label>End (s)<input min="0.1" step=".01" type="number" data-effect-time="end" value="'+item.end/1000+'"></label>')+(layoutIds.has(item.type) && item.type!=='film-grain' ? '<label>Layout background<input type="color" data-layout-paint="backgroundColor" value="'+(item.backgroundColor||'#171320')+'"></label>'+
        '<label>Corner radius<input type="range" min="0" max="45" step="1" data-layout-paint="radius" value="'+(item.radius??7)+'"></label>'+
        '<button class="button secondary" type="button" data-reset-layout-paint>Reset colors and corners</button>':'')+
      (layoutIds.has(item.type)||longEffectIds.has(item.type)?[['enter','Entrance',effectEnter],['exit','Exit',effectExit]].map(([key,label,choices])=>
        '<label>'+label+'<select data-effect-motion="'+key+'">'+[['','Preset default'],...choices].map(([id,name])=>
        '<option value="'+id+'"'+((item[key]??'')===id?' selected':'')+'>'+name+'</option>').join('')+'</select></label>').join(''):'')+
      (acceptsBacking(item)&&project()?.id?'<div class="layout-background-controls"><label>'+(isLayout(item)?'Layout background video':'Video inside keyed area')+'<select data-layout-background><option value="">Use color only</option>'+
        library.map(asset=>'<option value="'+asset.id+'"'+(asset.id===item.backgroundAssetId?' selected':'')+'>'+escapeLabel(asset.name)+'</option>').join('')+'</select></label>'+
        '<label class="button secondary timed-upload">'+(uploading?'Uploading video…':isLayout(item)?'Upload background video':'Upload replacement video')+
        '<input type="file" data-layout-upload accept="video/*,.mkv,.m4v"'+(uploading?' disabled':'')+'></label></div>':'')+
      (reelTransitionFor(item.type)?'<label>Transition sound<select data-transition-sound><option value="off"'+(item.layoutSoundOff?' selected':'')+'>None</option>'+
        soundPresets.map(({id,label})=>'<option value="'+id+'"'+(!item.layoutSoundOff&&(item.entranceSound??reelTransitionFor(item.type)[4])===id?' selected':'')+'>'+escapeLabel(label)+'</option>').join('')+'</select></label>':'')+
      (isBackgroundBlur(item)?'<label>Blur strength<input type="range" min="0" max="100" data-layout-paint="blurStrength" value="'+(item.blurStrength??50)+'"></label>':'')+
      (item.type==='bg-color'?'<label>Background tint<input type="color" data-layout-paint="tintColor" value="'+(item.tintColor??'#8058dc')+'"></label>':'')+
      (item.type==='color-wash'?'<label>Overlay color<input type="color" data-layout-paint="tintColor" value="'+(item.tintColor||'#ff2618')+'"></label><label>Opacity<input type="range" min="0" max="100" data-layout-paint="tintOpacity" value="'+(item.tintOpacity??35)+'"></label>':'')+
      (item.type==='bottom-vignette'?'<label>Vignette color<input type="color" data-layout-paint="vignetteColor" value="'+(item.vignetteColor||'#10091c')+'"></label>':'')+
      (chromaKeys.has(item.type)?'<label>Key type<select data-main-key-kind>'+[['chroma-green','Green screen'],['chroma-blue','Blue screen'],['chroma-custom','Custom colors']].map(([id,label])=>'<option value="'+id+'"'+(item.type===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Replacement color<input type="color" data-layout-paint="backgroundColor" value="'+(item.backgroundColor||'#000000')+'"></label>':'')+
      (item.type==='chroma-custom'?chromaControls(item):'')+
      (isLayout(item)?'<div class="layout-background-controls"><label>Border color<input type="color" data-layout-paint="layoutBorder" value="'+(item.layoutBorder??(item.type==='neon-frame'?'#36f5df':'#ffffff'))+'"></label>'+
        [['layoutWidth','Box width'],['layoutHeight','Box height']].map(([key,label])=>'<label>'+label+'<input type="range" min="15" max="100" data-layout-paint="'+key+'" value="'+(item[key]??Math.round(parseFloat(videoLook([item],(item.start+item.end)/2,frame.clientWidth||360,frame.clientHeight||640).viewport[key==='layoutWidth'?'width':'height'])))+'"></label>').join('')+
        '<p>Pause within the selected layout and drag the move handle.</p></div>':'')+
      (reelTransitionFor(item.type)?'':'<button type="button" class="button secondary" data-full-effect>Full video</button>')+'<button type="button" class="button secondary" data-remove-effect>Remove</button></div>' : '') +
      (recipe ? '<details class="reference-recipe"><summary>Reference recipe</summary><p>'+recipe.filters.join(' → ')+'</p><dl>'+
        recipe.adjustments.map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+(value>0?'+':'')+value+'</dd></div>').join('')+'</dl></details>' : '')+
      '<p>Drag the effect clip to move it or drag an edge to trim it.</p>'+groups+'</div>'
  }
  function commit() { change(); renderLane(); renderPanel(); repaint() }
  const escapeLabel=value=>value.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]))
  panel.addEventListener('input',event=>{
    if(!locked() && selected()?.type==='chroma-custom' && editChroma(event.target,selected())){change();repaint();return}
    const key=event.target.dataset.layoutPaint
    const item=selected()
    if(!key || !item || locked())return
    item[key]=event.target.type==='range'?event.target.valueAsNumber:event.target.value
    change()
    repaint()
  })
  panel.addEventListener('change',async event=>{
    const target=event.target,item=selected(),owner=project()
    if(!locked()&&item&&reelTransitionFor(item.type)&&target.matches('[data-transition-sound]')){
      item.layoutSoundOff=target.value==='off'
      item.entranceSound=item.layoutSoundOff?undefined:target.value
      return commit()
    }
    if(!locked()&&acceptsBacking(item)&&target.matches('[data-layout-background]')){
      item.backgroundAssetId=target.value||undefined
      return commit()
    }
    if(!locked()&&acceptsBacking(item)&&owner.id&&target.matches('[data-layout-upload]')&&target.files[0]&&!uploading){
      const form=new FormData()
      form.append('asset',target.files[0])
      uploading=true
      renderPanel()
      try{
        const asset=await api(assetUrl(owner.id)+'/video','POST',form)
        if(project()!==owner||!entries().includes(item))return
        library=[asset,...library.filter(row=>row.id!==asset.id)]
        item.backgroundAssetId=asset.id
        change()
        repaint()
      }catch(error){notice(error.message)}
      finally{uploading=false;if(panel.querySelector('.video-effects-panel'))renderPanel()}
      return
    }
    if(!locked()&&item&&target.matches('[data-main-key-kind]')&&chromaKeys.has(target.value)){
      item.type=target.value
      if(item.type==='chroma-custom'&&!item.chromaColors?.length)item.chromaColors=[{color:'#00ff00',tolerance:20,softness:18}]
      return commit()
    }
    const field=target.dataset.effectMotion
    if(!field || !selected() || locked())return
    selected()[field]=event.target.value||undefined
    change()
    repaint()
  })
  function remove(id) {
    project().document.videoEffects=entries().filter(clip=>clip.id!==id)
    if (selectedId===id) selectedId=undefined
    change()
    renderLane()
    if (panel.querySelector('.video-effects-panel')) renderPanel()
    repaint()
  }
  panel.addEventListener('click', event => {
    const tab=event.target.closest('[data-effect-category]')
    if (tab) {
      category=tab.dataset.effectCategory
      renderPanel()
      panel.scrollTop=0
      panel.querySelector('[aria-pressed="true"][data-effect-category]')?.focus()
      return
    }
    if (locked()) return
    if(selected()?.type==='chroma-custom' && changeChromaCount(event.target,selected()))return commit()
    if (event.target.closest('[data-reset-layout-paint]') && selected()){
      delete selected().backgroundColor
      delete selected().radius
      delete selected().layoutBorder
      delete selected().layoutWidth
      delete selected().layoutHeight
      return commit()
    }
    if (event.target.closest('[data-full-effect]') && selected() && !reelTransitionFor(selected().type)) {
      Object.assign(selected(),{start:0,end:project().durationMs || duration()})
      commit()
      return
    }
    const mainKey=event.target.closest('[data-main-key]')
    const add = mainKey||event.target.closest('[data-add-effect]')
    if (add && project()?.hasMedia) {
      const type = mainKey?'chroma-green':add.dataset.addEffect
      const existingKey=mainKey&&entries().findLast(item=>chromaKeys.has(item.type)&&item.start===0&&item.end===(project().durationMs||duration()))
      if(existingKey){selectedId=existingKey.id;renderPanel();return}
      const endOfVideo = project().durationMs || duration()
      if (endOfVideo < 100) return
      const grade=gradeIds.has(type)
      const full=grade || chromaKeys.has(type)
      const fixed=reelTransitionFor(type)?.[3]
      if(fixed&&endOfVideo<fixed)return notice('The video is too short for this transition.')
      const start = full ? 0 : bound(Math.round(time()),0,Math.max(0,endOfVideo-(fixed??100)))
      const end = full ? endOfVideo : Math.min(endOfVideo,start + (layoutIds.has(type) ? 5000 : (longEffectIds.has(type)||isBackgroundEffect({type})) ? 15000 : (reelTransitionFor(type)?.[3]??1500)))
      const clip = {id:crypto.randomUUID(),type,start,end,...(type==='chroma-custom'?{chromaColors:[{color:'#00ff00',tolerance:20,softness:18}]}:{})}
      selectedId = clip.id
      const existing=grade ? entries().filter(item=>!gradeIds.has(item.type) || item.start!==0 || item.end!==endOfVideo) : entries()
      project().document.videoEffects = [...existing,clip]
      if (video.paused && (layoutIds.has(type) || (longEffectIds.has(type) && !grade))) seek(Math.round(start + Math.min(450, (end - start) / 2)))
      commit()
    }
    if (event.target.closest('[data-remove-effect]') && selected()) {
      remove(selectedId)
    }
  })
  panel.addEventListener('input', event => {
    const property = event.target.dataset.effectTime
    const clip = selected()
    if (!property || !clip || locked()) return
    const ms = Math.round(event.target.valueAsNumber * 1000)
    if (!Number.isFinite(ms)) return
    const fixed=reelTransitionFor(clip.type)?.[3]
    if(fixed){
      if(property!=='start')return
      clip.start=bound(ms,0,Math.max(0,(project().durationMs||duration())-fixed))
      clip.end=clip.start+fixed
    } else if (property === 'start') clip.start = bound(ms,0,clip.end-100)
    else clip.end = bound(ms,clip.start+100,project().durationMs || duration())
    change()
    renderLane()
    repaint()
  })
  panel.addEventListener('change', event => {
    const property = event.target.dataset.effectTime
    const clip = selected()
    if (property && clip) event.target.value = clip[property] / 1000
  })
  timeline.addEventListener('pointerdown', event => {
    const node = event.target.closest('[data-effect-clip]')
    if (!node || locked() || event.button !== 0) return
    selectedId = node.dataset.effectClip
    const clip = selected()
    drag = {clip,node,pointer:event.pointerId,start:clip.start,end:clip.end,
      edge:reelTransitionFor(clip.type)?undefined:event.target.dataset.trim,x:event.clientX,scale:duration()/timeline.getBoundingClientRect().width}
    timeline.setPointerCapture(event.pointerId)
  })
  timeline.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return
    const {clip,node,start,end,x,scale,edge} = drag
    const delta = Math.round((event.clientX-x)*scale)
    const limit = project().durationMs || duration()
    if (edge === 'start') clip.start = bound(start+delta,0,end-100)
    else if (edge === 'end') clip.end = bound(end+delta,start+100,limit)
    else { clip.start = bound(start+delta,0,limit-(end-start)); clip.end = clip.start+end-start }
    place(node,clip)
    repaint()
  })
  function finish(event) {
    if (drag?.pointer !== event.pointerId) return
    const {clip,start,end} = drag
    drag = undefined
    if (clip.start !== start || clip.end !== end) change()
    if (event.type === 'pointerup' && clip.start === start && clip.end === end) seek(clip.start)
    openPanel()
    renderLane()
  }
  timeline.addEventListener('pointerup',finish)
  timeline.addEventListener('pointercancel',finish)
  timeline.addEventListener('lostpointercapture',finish)
  timeline.addEventListener('click', event => {
    const deletion=event.target.closest('[data-delete-effect-clip]')
    if (deletion && !locked()) return remove(deletion.dataset.deleteEffectClip)
    if (event.detail !== 0 || locked()) return
    const target = event.target.closest('[data-effect-clip]')
    if (!target) return
    selectedId = target.dataset.effectClip
    seek(selected().start)
    openPanel()
    renderLane()
  })
  function paint(ms) {
    const clips = entries()
    if (!clips.length && !painted) return
    painted = Boolean(clips.length)
    const look = videoLook(clips,ms,frame.clientWidth || 540,frame.clientHeight || 960)
    const backingHost = look.replacementClip ? source : frame
    if (backingVideo.parentElement !== backingHost) backingHost.prepend(backingVideo)
    paintBacking(look.replacementClip ?? look.layoutClip,ms)
    paintTransition(clips,ms)
    frame.style.background = look.background
    Object.assign(source.style,look.viewport)
    Object.assign(foreground.style,look.viewport,{boxShadow:''})
    paintGrade(look)
    paintChroma(look.chroma==='custom'?look.chromaColors:[])
    const visualFilter=effectFilter(look,'preview-chroma','preview-reference-grade','preview-main-key')
    const backdrop=backgroundPreview(clips,ms)
    Object.assign(video.style,look.media,{filter:[visualFilter==='none'?'':visualFilter,backdrop].filter(Boolean).join(' ')||'none'})
    Object.assign(subject.style,look.media,{filter:visualFilter})
    treatment.hidden = !(look.opacity || look.washOpacity || look.bars || look.bottom || look.grain?.opacity)
    grain.hidden = !look.grain?.opacity
    if (!grain.hidden) Object.assign(grain.style,look.grain)
    tint.style.background = look.overlay
    tint.style.opacity = look.opacity
    wash.style.background=look.wash
    wash.style.opacity=look.washOpacity
    treatment.style.setProperty('--bottom-vignette', look.bottom)
    treatment.style.setProperty('--vignette-color',look.bottomColor)
    const active=entries().filter(item=>layoutIds.has(item.type)&&item.type!=='film-grain'&&ms>=item.start&&ms<item.end)
      .reduce((latest,item)=>!latest||item.start>=latest.start?item:latest,undefined)
    bubbleHandle.hidden=video.paused===false || !panel.querySelector('.video-effects-panel') || !isLayout(active) || active!==selected()
    if(!bubbleHandle.hidden){
      bubbleHandle.style.left='calc('+look.viewport.left+' + '+look.viewport.width+' / 2)'
      bubbleHandle.style.top='calc('+look.viewport.top+' + '+look.viewport.height+' / 2)'
    }
    treatment.style.setProperty('--effect-bar',look.bars * 100 + '%')
    const kind=look.decor?.kind
    decor.hidden=!kind
    decor.style.opacity=look.decor?.opacity ?? 0
    if (previousDecor!==kind) {
      decor.innerHTML=kind ? decoration(kind,'effect-preview') : ''
      previousDecor=kind
      collageFrame=undefined
    }
    if (kind==='collage' && collageFrame!==Math.floor(ms/66) && video.readyState>=2) {
      paintCollage(decor.firstElementChild,video)
      collageFrame=Math.floor(ms/66)
    }
  }
  function layoutCenter(item,rect){
    const look=videoLook([item],(item.start+item.end)/2,rect.width||360,rect.height||640)
    return {x:item.x??parseFloat(look.viewport.left)+parseFloat(look.viewport.width)/2,
      y:item.y??parseFloat(look.viewport.top)+parseFloat(look.viewport.height)/2}
  }
  bubbleHandle.addEventListener('pointerdown',event=>{
    const item=selected(), rect=frame.getBoundingClientRect()
    if(event.button!==0 || !isLayout(item) || !rect.width || !rect.height || locked())return
    bubbleDrag={item,pointer:event.pointerId,x:event.clientX,y:event.clientY,baseX:layoutCenter(item,rect).x,baseY:layoutCenter(item,rect).y,rect}
    event.preventDefault()
  })
  window.addEventListener('pointermove',event=>{
    if(!bubbleDrag || event.pointerId!==bubbleDrag.pointer || !entries().includes(bubbleDrag.item))return
    const {item,x,y,baseX,baseY,rect}=bubbleDrag
    item.x=bound(baseX+100*(event.clientX-x)/rect.width,0,100)
    item.y=bound(baseY+100*(event.clientY-y)/rect.height,0,100)
    repaint()
  })
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,event=>{
    if(!bubbleDrag || event.pointerId!==bubbleDrag.pointer)return
    if(entries().includes(bubbleDrag.item))change()
    bubbleDrag=undefined
  })
  bubbleHandle.addEventListener('keydown',event=>{
    const delta={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}[event.key],item=selected()
    if(!delta || !isLayout(item) || locked())return
    event.preventDefault()
    const center=layoutCenter(item,frame.getBoundingClientRect())
    item.x=bound(center.x+delta[0],0,100)
    item.y=bound(center.y+delta[1],0,100)
    change()
    repaint()
  })
  return {renderLane,renderPanel,paint,pauseBackdrop:()=>backingVideo.pause()}
}
