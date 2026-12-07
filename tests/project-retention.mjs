import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir, mkdtemp} from 'node:fs/promises'
import path from 'node:path'
import {defaultStyle, documentSchema} from '../shared/captions.mjs'

const runtime = path.resolve('.studio')
await mkdir(runtime,{recursive:true})
const scratch = await mkdtemp(path.join(runtime,'retention-'))
process.env.DATABASE_URL = 'file:../.studio/'+path.basename(scratch)+'/test.db'
process.env.STORAGE_DRIVER = 'local'
process.env.NODE_ENV = 'development'
process.env.RENDER_ENCODER = 'cpu'
execFileSync(process.execPath,['server/migrate.mjs'])
const {db} = await import('../server/db.mjs')
const {runJob} = await import('../server/jobs.mjs')
const {purgeExpiredProjects} = await import('../server/project-retention.mjs')
const {projectPrefix, retentionMs} = await import('../server/project-storage.mjs')
const {listProjectObjects, store, remove} = await import('../server/storage.mjs')

const source = path.join(scratch,'source.mp4')
execFileSync(process.env.FFMPEG_PATH || 'ffmpeg',['-v','error','-f','lavfi','-i','color=blue:s=90x160:r=24',
  '-t','0.5','-c:v','libx264','-pix_fmt','yuv420p',source])
const userId = crypto.randomUUID()
const id = crypto.randomUUID()
const title = 'City Reel'
const name = 'Test Creator'
const legacy = userId+'/'+id
const prefix = projectPrefix({id,userId,title},name)
const trackId = 'source'
const document = documentSchema.parse({style:defaultStyle,tracks:[{id:trackId,label:'Source',cues:[]}]})
const fixtureKeys = [legacy+'/source.mp4',prefix+'/assets/music.m4a',prefix+'/untracked.mp4']

try {
  assert.match(prefix,/^projects\/test-creator-[\da-f-]+\/city-reel-[\da-f-]+$/)
  await db.user.create({data:{id:userId,name,email:userId+'@example.test'}})
  await db.project.create({data:{id,userId,title,mediaKey:fixtureKeys[0],width:90,height:160,fps:24,durationMs:500,document}})
  const draft = await db.project.create({data:{userId,title,document}})
  for (const key of fixtureKeys) await store(key,source)
  await db.projectAsset.create({data:{projectId:id,kind:'music',name:'Test audio',key:fixtureKeys[1],durationMs:500}})
  async function exportVideo() {
    const job = await db.job.create({data:{projectId:id,type:'export',input:{trackId,revision:0,resolution:'720p',renderMode:'fast'}}})
    await runJob(job.id,['export'])
    const done = await db.job.findUniqueOrThrow({where:{id:job.id}})
    assert.equal(done.state,'done',done.error)
    fixtureKeys.push(done.result.key)
    assert.ok(done.result.key.startsWith(prefix+'/exports/'))
  }
  const started = Date.now()
  await exportVideo()
  const {expiresAt} = await db.project.findUniqueOrThrow({where:{id}})
  assert.ok(+expiresAt >= started+retentionMs && +expiresAt <= Date.now()+retentionMs)
  await exportVideo()
  assert.deepEqual((await db.project.findUniqueOrThrow({where:{id}})).expiresAt,expiresAt)
  await purgeExpiredProjects(new Date(+expiresAt-1))
  assert.ok(await db.project.findUnique({where:{id}}))
  const active = await db.job.create({data:{projectId:id,type:'export',input:{}}})
  await purgeExpiredProjects(expiresAt)
  assert.ok(await db.project.findUnique({where:{id}}))
  await db.job.update({where:{id:active.id},data:{state:'cancelled'}})
  await purgeExpiredProjects(expiresAt)
  assert.equal(await db.project.findUnique({where:{id}}),null)
  assert.equal(await db.job.count({where:{projectId:id}}),0)
  assert.equal(await db.projectAsset.count({where:{projectId:id}}),0)
  assert.equal((await listProjectObjects(prefix)).size,0)
  assert.equal((await listProjectObjects(legacy)).size,0)
  assert.ok(await db.project.findUnique({where:{id:draft.id}}))
  console.log('Verified first export expiry, no reset on re-export, active job protection, and project file cleanup.')
} finally {
  await db.$disconnect()
  await Promise.all(fixtureKeys.map(remove))
}
