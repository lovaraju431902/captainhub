import { db } from './db.mjs'
import { listProjectObjects, remove } from './storage.mjs'

const active = {state:{in:['queued','running']}}
const cleanupLeaseMs = 5 * 60 * 1000

export async function purgeExpiredProjects(now = new Date()) {
  const due = {
    expiresAt:{lte:now},
    OR:[{purgeStartedAt:null},{purgeStartedAt:{lt:new Date(+now-cleanupLeaseMs)}}],
  }
  const candidates = await db.project.findMany({
    where:{...due,jobs:{none:active}}, orderBy:{expiresAt:'asc'}, take:20, select:{id:true},
  })
  for (const {id} of candidates) {
    try {
      const project = await db.$transaction(async tx=>{
        const claimed = await tx.project.updateMany({where:{id,...due},data:{purgeStartedAt:now}})
        if (!claimed.count) return null
        if (await tx.job.count({where:{projectId:id,...active}})) {
          await tx.project.update({where:{id},data:{purgeStartedAt:null}})
          return null
        }
        return tx.project.findUnique({where:{id},select:{
          userId:true,mediaKey:true,storagePrefix:true,
          assets:{select:{key:true}},jobs:{select:{result:true}},
        }})
      })
      if (!project) continue
      const legacyPrefix = project.userId+'/'+id
      const keys = new Set([project.mediaKey,...project.assets.map(asset=>asset.key),
        ...project.jobs.map(job=>job.result?.key)].filter(Boolean))
      for (const prefix of [legacyPrefix,project.storagePrefix].filter(Boolean)) {
        for (const key of await listProjectObjects(prefix)) keys.add(key)
      }
      // Keep the database record until every deletion succeeded so a later sweep can retry.
      for (const key of keys) await remove(key)
      await db.project.deleteMany({where:{id,purgeStartedAt:now}})
    } catch (error) {
      console.error('Expired project cleanup failed:',id,error.code ?? error.name)
    }
  }
}

export function startProjectRetention() {
  let busy = false
  async function sweep() {
    if (busy) return
    busy = true
    try { await purgeExpiredProjects() }
    catch (error) { console.error('Project retention unavailable:',error.code ?? error.name) }
    finally { busy = false }
  }
  void sweep()
  setInterval(sweep,60_000).unref()
}
