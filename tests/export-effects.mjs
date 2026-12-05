import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, readFile} from 'node:fs/promises'
import path from 'node:path'
import {defaultStyle, documentSchema, makeCue} from '../shared/captions.mjs'
import {effectIds} from '../shared/video-effects.mjs'

const runtime = path.resolve('.studio')
const scratch = await mkdtemp(path.join(runtime, 'export-effects-'))
process.env.DATABASE_URL = 'file:../.studio/' + path.basename(scratch) + '/test.db'
process.env.NODE_ENV = 'development'
process.env.STORAGE_DRIVER = 'local'
process.env.RENDER_ENCODER = 'cpu'
process.env.RENDER_CAPTION_BUNDLE ||= path.join(runtime, 'effects-fixed-bundle')
const {db} = await import('../server/db.mjs')
const {runJob} = await import('../server/jobs.mjs')
const {store, remove} = await import('../server/storage.mjs')
const {probe} = await import('../server/media.mjs')
const ffmpeg = args => execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v','error',...args])
const userId = crypto.randomUUID()
const mediaKeys = []
const testVideo = path.join(scratch,'input.mp4')
const poster = path.join(scratch,'end.png')
const durationMs = (effectIds.length+1)*600
const clip = (type,start,end) => ({id:crypto.randomUUID(),type,start,end})
const frame = (filename,ms) => ffmpeg(['-ss',String(ms/1000),'-i',filename,'-frames:v','1','-vf','scale=48:80','-pix_fmt','rgb24','-f','rawvideo','-threads','1','pipe:1'])
const difference = (a,b) => a.reduce((sum, value,i) => sum + Math.abs(value-b[i]),0)/a.length
const track = {id:'source',label:'Source',cues:[]}

try {
  execFileSync(process.execPath,['server/migrate.mjs'],{stdio:'inherit'})
  ffmpeg(['-f','lavfi','-i','testsrc2=s=144x240:r=30','-f','lavfi','-i','sine=frequency=420:sample_rate=48000',
    '-t',String(durationMs/1000),'-c:v','libx264','-c:a','aac',testVideo])
  ffmpeg(['-f','lavfi','-i','color=lime:s=144x240','-frames:v','1','-threads','1',poster])
  await db.user.create({data:{id:userId,name:'Export QA',email:userId+'@example.test'}})
  async function exportVideo(name, document, renderMode) {
    const id = crypto.randomUUID()
    const mediaKey = `${userId}/${id}/source.mp4`
    await store(mediaKey,testVideo)
    mediaKeys.push(mediaKey)
    await db.project.create({data:{id,userId,title:name,mediaKey,width:144,height:240,fps:30,durationMs,document:documentSchema.parse(document)}})
    const job = await db.job.create({data:{type:'export',projectId:id,input:{trackId:track.id,revision:0,resolution:'720p',renderMode}}})
    await runJob(job.id,['export'])
    const finished = await db.job.findUniqueOrThrow({where:{id:job.id}})
    assert.equal(finished.state,'done',finished.error)
    mediaKeys.push(finished.result.key)
    return path.join(runtime,'objects',finished.result.key)
  }

  const clips = effectIds.map((id,i) => clip(id, i*600+100, i*600+500))
  const base = {style:defaultStyle,tracks:[track]}
  const fast = await exportVideo('All video effects',{...base,videoEffects:clips},'fast')
  const baseline = await exportVideo('Control',base,'fast')
  assert.ok((await probe(fast)).hasAudio,'Source audio survives video effects')
  assert.ok(difference(frame(fast,0),frame(baseline,0)) < 3,'Before the first effect')
  assert.ok(difference(frame(fast,600),frame(baseline,600)) < 3,'Between effects')
  assert.ok(difference(frame(fast,durationMs-300),frame(baseline,durationMs-300)) < 3,'After the last effect')
  for (const {type,start} of clips) {
    const ms = start + 200
    const delta = difference(frame(fast,ms),frame(baseline,ms))
    assert.ok(delta > .6, `${type} did not alter the exported frame (${delta})`)
  }
  console.log(`Verified ${clips.length} video effects and layouts in the exported MP4.`)

  const posterData = 'data:image/png;base64,' + (await readFile(poster)).toString('base64')
  const styled = await exportVideo('Full style',{
    ...base,
    thumbnail:{image:{name:'end.png',data:posterData},duration:500},
    videoEffects:[clip('flash',500,1300)],
    tracks:[{...track,cues:[makeCue('Styled captions',500,1300)]}],
  },'styled')
  const metadata = await probe(styled)
  assert.ok(metadata.hasAudio,'Full style preserves audio')
  assert.ok(metadata.durationMs >= durationMs + 400,'Thumbnail extends the frame duration')
  const still = frame(styled,durationMs+200)
  const center = (40*48+24)*3
  assert.ok(still[center+1] > 180 && still[center] < 30,'Thumbnail is visible')
  assert.ok(difference(frame(styled,900),frame(baseline,900)) > 18,'Full style keeps the flash effect')
  console.log('Full style preserved the video effect, source audio and end thumbnail.')
} finally {
  await db.$disconnect()
  await Promise.all(mediaKeys.map(remove))
}
