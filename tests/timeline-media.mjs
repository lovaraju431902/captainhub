import assert from 'node:assert/strict'
import {execFileSync, spawn} from 'node:child_process'
import {createHmac} from 'node:crypto'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {defaultStyle,makeCue} from '../shared/captions.mjs'
import {captionStyleFor,compositionFor} from '../shared/styles.mjs'

const home = path.resolve('.studio')
await mkdir(home,{recursive:true})
const folder = await mkdtemp(path.join(home,'timeline-media-test-'))
const bundle = path.join(home,'style-demo-final-bundle')
const env = {...process.env,PORT:'34357',HOST:'127.0.0.1',NODE_ENV:'development',STORAGE_DRIVER:'local',
  DATABASE_URL:'file:../.studio/'+path.basename(folder)+'/test.db',RABBITMQ_URL:'',REDIS_URL:'',
  BETTER_AUTH_URL:'http://127.0.0.1:34357',BETTER_AUTH_SECRET:crypto.randomUUID()+crypto.randomUUID(),
  RENDER_CAPTION_BUNDLE:process.env.RENDER_CAPTION_BUNDLE || (existsSync(path.join(bundle,'index.html')) ? bundle : '')}
Object.assign(process.env,env)
const {db} = await import('../server/db.mjs')
const {remove} = await import('../server/storage.mjs')
const {toAss} = await import('../server/media.mjs')
const ffmpeg = args=>execFileSync('ffmpeg',['-v','error','-y',...args])
const media = name=>path.join(folder,name)
const token = crypto.randomUUID()
const signed = encodeURIComponent(token+'.'+createHmac('sha256',env.BETTER_AUTH_SECRET).update(token).digest('base64'))
const cookie = 'better-auth.session_token='+signed
const restore = new Set()
let server
async function request(route,method='GET',body,expected) {
  const headers={origin:env.BETTER_AUTH_URL,cookie}
  if(body && !(body instanceof FormData))headers['content-type']='application/json'
  const response=await fetch(env.BETTER_AUTH_URL+route,{method,headers,body:body instanceof FormData?body:body&&JSON.stringify(body)})
  if (expected ? response.status!==expected : !response.ok) {
    throw new Error(method+' '+route+' returned '+response.status+' '+await response.text())
  }
  return response
}
async function json(...args){return (await request(...args)).json()}
async function upload(field,filename){
  const data=new FormData()
  data.set(field,new Blob([await readFile(media(filename))]),filename)
  return data
}
async function until(fn,count=600){
  for(let i=0;i<count;i++){
    const result=await fn()
    if(result)return result
    await wait(200)
  }
  throw new Error('Timed out waiting for CaptainHub')
}
function pixel(file,second,x,y) {
  return ffmpeg(['-ss',String(second),'-i',file,'-frames:v','1','-vf',`crop=2:2:iw*${x}:ih*${y}`,'-pix_fmt','rgb24','-f','rawvideo','-threads','1','pipe:1'])
}
function power(file,second,frequency){
  const buffer=ffmpeg(['-ss',String(second),'-i',file,'-t','0.2','-vn','-ac','1','-ar','8000','-f','s16le','pipe:1'])
  let cosine=0,sine=0
  for(let i=0;i<buffer.length/2;i++) {
    const sample=buffer.readInt16LE(i*2), theta=i*frequency*2*Math.PI/8000
    cosine+=sample*Math.cos(theta)
    sine+=sample*Math.sin(theta)
  }
  return Math.hypot(cosine,sine)/(buffer.length/2)
}
try {
  execFileSync(process.execPath,['server/migrate.mjs'],{env,stdio:'inherit'})
  const userId=crypto.randomUUID()
  await db.user.create({data:{id:userId,name:'Timeline QA',email:userId+'@example.test',creditBalance:100}})
  await db.session.create({data:{id:crypto.randomUUID(),userId,token,expiresAt:new Date(Date.now()+3600000)}})
  ffmpeg(['-f','lavfi','-i','color=navy:s=120x216:r=30:d=4','-f','lavfi','-i','sine=frequency=440:duration=4',
    '-c:v','libx264','-c:a','aac',media('source.mp4')])
  ffmpeg(['-f','lavfi','-i','color=red:s=100x100:r=30:d=4','-c:v','libx264',media('insert.mp4')])
  ffmpeg(['-f','lavfi','-i','sine=frequency=880:duration=2.8',media('music.wav')])
  server=spawn(process.execPath,['server/index.mjs'],{env,stdio:'inherit'})
  await until(()=>json('/api/config').catch(()=>null))
  const {id}=await json('/api/projects','POST',{title:'Timeline QA'},201)
  const route='/api/projects/'+id
  let project=await json(route+'/media','POST',await upload('video','source.mp4'))
  const main=await db.project.findUniqueOrThrow({where:{id}})
  restore.add(main.mediaKey)
  const video=await json(route+'/assets/video','POST',await upload('asset','insert.mp4'),201)
  const music=await json(route+'/assets/music','POST',await upload('asset','music.wav'),201)
  for(const asset of await db.projectAsset.findMany({where:{projectId:id}}))restore.add(asset.key)
  assert.ok(video.durationMs>=2900&&video.durationMs<=3000)
  const partial=await fetch(env.BETTER_AUTH_URL+route+'/assets/'+music.id,{headers:{cookie,range:'bytes=0-95'}})
  assert.equal(partial.status,206)
  assert.match(partial.headers.get('content-type'),/^audio\/mp4/)
  const unrelated=await json('/api/projects','POST',{title:'Other project'},201)
  await request('/api/projects/'+unrelated.id+'/assets/'+video.id,'GET',undefined,404)

  const appearance={font:'Lato',lines:3,color:'#44ff00',lineTypography:[null,null,{font:'Arial',caseMode:'upper'}]}
  const first={...makeCue('One two three caption',0,800),appearance}
  const second=makeCue('Default caption',3150,3850)
  assert.equal(captionStyleFor(defaultStyle,first).font,'Lato')
  assert.equal(captionStyleFor(defaultStyle,second).font,defaultStyle.font)
  assert.equal(compositionFor([first,second],defaultStyle,{width:120,height:216,fps:30,durationMs:4000}).captions.sections.length,2)
  const subtitles=toAss([first,second],defaultStyle,120,216)
  assert.match(subtitles,/Style: Caption0,Lato/)
  assert.match(subtitles,/Style: Caption1,Inter/)
  assert.match(subtitles,/\\fnArial/)
  const trackId=project.document.tracks[0].id
  const colored=process.argv.includes('--color')
  const insert={id:crypto.randomUUID(),assetId:video.id,kind:'video',name:video.name,start:850,end:2800,sourceStart:100,
    x:75,y:50,width:40,height:50,scale:100,fit:'cover',backing:colored?'color':'float',backingColor:'#172319',
    effects:['motivation-box','vibrant']}
  const background={id:crypto.randomUUID(),assetId:music.id,kind:'music',name:music.name,start:1100,end:2600,sourceStart:200,volume:45}
  const document={style:defaultStyle,tracks:[{id:trackId,label:'Original',cues:[first,second]}],timelineMedia:[insert,background]}
  await json(route,'PATCH',{title:project.title,revision:project.revision,document:{...document,timelineMedia:[{...insert,sourceStart:2990}]}},422)
  const saved=await json(route,'PATCH',{title:project.title,revision:project.revision,document})
  project=await json(route)
  assert.deepEqual(project.document.tracks[0].cues[0].appearance,appearance)
  assert.equal(project.document.tracks[0].cues[1].appearance,undefined)

  const renderMode=process.argv.includes('--fast')?'fast':'styled'
  const queued=await json(route+'/jobs','POST',{type:'export',trackId,revision:saved.revision,resolution:'720p',renderMode},202)
  const finished=await until(async()=>{
    const job=await json(route+'/jobs/'+queued.id)
    assert.notEqual(job.state,'failed',job.error)
    return job.state==='done'&&job
  })
  const record=await db.job.findUniqueOrThrow({where:{id:finished.id}})
  restore.add(record.result.key)
  const output=media('result.mp4')
  await writeFile(output,Buffer.from(await (await request(route+'/jobs/'+finished.id+'/download')).arrayBuffer()))
  const inserted=pixel(output,1.7,.75,.5)
  const layout=pixel(output,1.7,.57,.28)
  const untouched=pixel(output,1.7,.25,.5)
  const after=pixel(output,3.1,.75,.5)
  assert.ok(inserted[0]>170 && inserted[2]<50,[...inserted])
  assert.ok(layout[0]<80 && (colored ? layout[2]<80 && layout[1]>20 : layout[2]>90),[...layout])
  assert.ok(untouched[2]>90 && untouched[0]<50,[...untouched])
  assert.ok(after[2]>90 && after[0]<50,[...after])
  assert.ok(power(output,1.6,880)>150,'Music is audible within its selected range')
  assert.ok(power(output,.4,880)<40 && power(output,3,880)<40,'Music respects its timeline boundaries')
  assert.ok(power(output,1.6,440)>500,'Original audio is preserved underneath')
  console.log('Verified private uploads, caption appearance, insert placement and effects, and timed background music in the '+renderMode+' MP4.')
}finally{
  if(server && server.exitCode===null){const stop=once(server,'exit');server.kill();await stop}
  await Promise.allSettled([...restore].map(remove))
  await db.$disconnect()
}
