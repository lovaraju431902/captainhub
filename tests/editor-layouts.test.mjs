import assert from 'node:assert/strict'
import {test} from 'node:test'
import {defaultStyle,documentSchema,makeCue} from '../shared/captions.mjs'
import {randomCaptionClips} from '../shared/caption-sounds.mjs'
import {backgroundAt,canvasArtwork} from '../shared/canvas-backgrounds.mjs'
import {layoutEntranceSound,suppressLayoutSound,syncLayoutSounds} from '../shared/layout-sounds.mjs'
import {backdropAt,visibleBackdrop} from '../shared/video-backdrops.mjs'
import {layouts,videoLook} from '../shared/video-effects.mjs'
const id=()=>crypto.randomUUID()
const effect=(type,start,end,fields={})=>({id:id(),type,start,end,...fields})
const doc=()=>({style:defaultStyle,tracks:[{id:'original',label:'Original',cues:[]}]})

test('generated and saved sound effects can exceed the former 80-clip cap',()=>{
  const cues=Array.from({length:120},(_,i)=>makeCue('Word '+i,i*500,i*500+200))
  const soundEffects=randomCaptionClips(cues,60000)
  assert.equal(soundEffects.length,120)
  const videoEffects=Array.from({length:81},(_,i)=>effect('camera-push',i*500,i*500+200))
  assert.equal(documentSchema.safeParse({...doc(),videoEffects,soundEffects}).success,true)
})
test('each real layout gets an independent synchronized entrance sound',()=>{
  const videoEffects=layouts.filter(([type])=>type!=='film-grain').map(([type],i)=>effect(type,i*1000,i*1000+500))
  const project={...doc(),videoEffects:[...videoEffects,effect('color-wash',0,500),effect('film-grain',0,500)]}
  const clips=syncLayoutSounds(project)
  assert.equal(clips.length,videoEffects.length)
  assert.equal(new Set(clips.map(clip=>clip.sound)).size,clips.length)
  assert.equal(layoutEntranceSound('color-wash'),undefined)
  const layout=videoEffects[0]
  clips[0].volume=11
  layout.start=200
  assert.equal(syncLayoutSounds(project)[0].start,200)
  assert.equal(project.soundEffects[0].volume,11)
  suppressLayoutSound(project,project.soundEffects[0])
  assert.equal(syncLayoutSounds(project).length,videoEffects.length-1)
  project.videoEffects=[]
  assert.deepEqual(syncLayoutSounds(project),[])
})
test('framed artwork and transparent artwork can be active together',()=>{
  const canvas={backgrounds:[{id:id(),start:0,end:900,background:'static-solid-color',color:'#abcabc'},
    {id:id(),start:50,end:950,background:'static-solid-color',color:'#e21912',placement:'overlay',opacity:37}]}
  assert.equal(documentSchema.safeParse({...doc(),canvas}).success,true)
  assert.equal(backgroundAt(canvas,100).color,'#abcabc')
  assert.equal(backgroundAt(canvas,100,true).color,'#e21912')
  assert.match(canvasArtwork(canvas,'test',100),/<g opacity="0.37">/)
})
test('transparent video stays separate from scene placement and tint settings survive',()=>{
  const subject={kind:'video',backdropMode:'subject',start:0,end:1000}
  const transparent={kind:'video',backdropMode:'overlay',start:0,end:1000}
  assert.equal(backdropAt([subject,transparent],100),subject)
  const keyed={...subject,start:50,end:500,effects:['chroma-green']}
  assert.equal(visibleBackdrop(subject,[subject,keyed],100),true)
  assert.equal(visibleBackdrop(keyed,[subject,keyed],100),true)
  const layoutClip={...keyed,backdropMode:'split'}
  assert.equal(visibleBackdrop(subject,[subject,layoutClip],100),false)
  assert.equal(visibleBackdrop(subject,[subject,layoutClip],600),true)
  const layout=effect('lower-split',0,1000,{backgroundAssetId:id()})
  const tint=effect('color-wash',0,1000,{tintColor:'#c9052e',tintOpacity:42})
  const look=videoLook([layout,tint],500,160,240)
  assert.equal(look.layoutClip,layout)
  const key=effect('chroma-green',100,800,{backgroundAssetId:id()})
  assert.equal(videoLook([layout,key],99,160,240).replacementClip,undefined)
  assert.equal(videoLook([layout,key],100,160,240).replacementClip,key)
  assert.equal(videoLook([layout,key],799,160,240).replacementClip,key)
  assert.equal(videoLook([layout,key],800,160,240).replacementClip,undefined)
  assert.equal(videoLook([layout,key],100,160,240,true).replacementClip,undefined)
  assert.equal(look.wash,'#c9052e')
  assert.equal(look.washOpacity,.42)
  assert.equal(documentSchema.safeParse({...doc(),videoEffects:[layout,tint]}).success,true)
})

test('Lime Signature retints its halo and retains gradient shading', async () => {
  const {catalog, compositionFor}=await import('../shared/styles.mjs')
  const style=catalog.find(template=>template.id==='lime-signature').style
  const video={width:360,height:640,fps:30,durationMs:1000}
  const cue=makeCue('Inspired speech',0,900)
  const rows=(appearance)=>compositionFor([{...cue,appearance}],style,video).captions.sections[0].style.reference.rows
  const baseline=compositionFor([cue],style,video).style.reference.rows
  for(const key of ['color','highlight']){
    const [headline,signature]=rows({[key]:'#ff0000'})
    const [red,green,blue]=[1,3,5].map(index=>parseInt(headline.glow.slice(index,index+2),16))
    assert.ok(red>150&&green<45&&blue<45)
    assert.equal(new Set(headline.gradient).size,baseline[0].gradient.length)
    if(key==='highlight')assert.deepEqual(signature,baseline[1])
  }
  assert.equal(rows({highlight:'#ff0000',glowColor:'#0022ff'})[0].glow,'#0022ff')
})
