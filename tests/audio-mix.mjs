import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {addCaptionAudio,inScratch,normalizeTimelineAsset,probe} from '../server/media.mjs'
import {audioGain} from '../shared/audio-mix.mjs'
import {captionSoundEvents,soundEffectEvents,soundSampleRate} from '../shared/caption-sounds.mjs'
import {defaultStyle,documentSchema,makeCue} from '../shared/captions.mjs'

const ffmpeg = args => execFileSync('ffmpeg',['-v','error','-y',...args])
const cue=makeCue('Sample',0,500)
assert.equal(audioGain({volume:42,muted:true}),0)
assert.deepEqual(soundEffectEvents([{sound:'soft-tap',start:0,volume:100,muted:true}]),[])
assert.deepEqual(captionSoundEvents([cue],{id:'auto',trigger:'caption',volume:100,muted:true},2000),[])
const audioMix={original:{volume:0,muted:true},master:{volume:50},music:{volume:60}}
const doc=documentSchema.parse({style:defaultStyle,tracks:[{id:'original',label:'Original',cues:[cue]}],audioMix})
assert.deepEqual(doc.audioMix,audioMix)

await inScratch(async folder=>{
  const file=name=>path.join(folder,name)
  const tone=(name,frequency)=>ffmpeg(['-f','lavfi','-i','color=s=80x128:r=24:d=2','-f','lavfi','-i',`sine=f=${frequency}:d=2`,
    '-c:v','libx264','-threads','1','-c:a','aac',file(name)])
  tone('original.mp4',220)
  tone('insert.mp4',440)
  tone('music.mp4',660)
  await normalizeTimelineAsset(file('insert.mp4'),file('normalized.mp4'),'video',1600)
  assert.equal((await probe(file('normalized.mp4'))).hasAudio,true)
  const samples=Buffer.alloc(Math.round(soundSampleRate*.35)*2)
  for(let i=0;i<samples.length/2;i++) samples.writeInt16LE(Math.round(3200*Math.sin(2*Math.PI*i*880/soundSampleRate)),2*i)
  const localSound={data:samples.toString('base64')}
  const clips=[
    {kind:'video',file:file('normalized.mp4'),sourceStart:220,start:400,end:1120,gain:.35},
    {kind:'music',file:file('music.mp4'),sourceStart:100,start:800,end:1800,gain:.6},
  ]
  const options={clips,original:0,master:.5,localSound}
  const sounds=[{id:'local',ms:1200,gain:.6}]
  const mix=async (name,overrides)=>await addCaptionAudio(file('original.mp4'),file('original.mp4'),file(name),folder,sounds,2000,undefined,{...options,...overrides})
  await mix('mixed.mp4',{})
  await mix('louder.mp4',{master:1})
  await mix('muted.mp4',{master:0})
  function amplitude(name,start,hz){
    const pcm=ffmpeg(['-ss',String(start),'-i',file(name),'-t','0.10','-map','0:a:0','-ac','1','-ar','12000','-f','s16le','pipe:1'])
    let sine=0,cosine=0
    for(let i=0;i<pcm.length/2;i++){
      const sample=pcm.readInt16LE(2*i)/32768
      const phase=2*Math.PI*i*hz/12000
      sine+=sample*Math.sin(phase)
      cosine+=sample*Math.cos(phase)
    }
    return 4*Math.hypot(sine,cosine)/pcm.length
  }
  assert.ok(amplitude('mixed.mp4',.53,440)>.008,'insert audio is audible during its trim')
  assert.ok(amplitude('mixed.mp4',1.3,440)<.001,'insert audio ends at its clip boundary')
  assert.ok(amplitude('mixed.mp4',1.3,220)<.001,'original is muted')
  assert.ok(amplitude('mixed.mp4',1.3,880)>.006,'synced effect is audible')
  const music=amplitude('mixed.mp4',1.62,660)
  assert.ok(music>.01,'music is audible')
  assert.ok(Math.abs(amplitude('louder.mp4',1.62,660)/music-2)<.15,'master gain scales the mix')
  assert.equal((await probe(file('muted.mp4'))).hasAudio,false,'master mute strips audio from export')
})
console.log('Verified saved mixer settings, clip audio retention, timed MP4 mix, and master mute.')
