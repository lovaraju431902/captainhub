import Redis from 'ioredis'
import {setTimeout as delay} from 'node:timers/promises'
import { createHash, randomUUID } from 'node:crypto'

const redisUrl = process.env.REDIS_URL?.trim()
const redis = redisUrl ? new Redis(redisUrl, {
  lazyConnect: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  commandTimeout: 150,
}) : undefined
redis?.on('error', () => {}) // Reads can fall back to the database or media store.
void redis?.connect().catch(() => {})

const inflight = new Map()

export async function cachedRead(namespace, parts, seconds, read, {exclusive=false,signal}={}) {
  const key = 'captainhub:read:v1:' + namespace + ':' +
    createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  if (inflight.has(key)) return inflight.get(key)
  const pending = (async () => {
    if (redis?.status === 'ready') {
      try {
        const hit = await redis.get(key)
        if (hit !== null) return JSON.parse(hit)
      } catch {}
    }
    const lockKey=key+':inflight'
    let lease
    if(exclusive&&redis?.status==='ready'){
      const token=randomUUID(),until=Date.now()+180000
      while(redis.status==='ready'){
        signal?.throwIfAborted()
        try{
          const existing=await redis.get(key)
          if(existing!==null)return JSON.parse(existing)
          if(await redis.set(lockKey,token,'EX',1200,'NX')){
            lease=token
            break
          }
        }catch{break}
        if(Date.now()>until)throw Object.assign(new Error('An identical AI request is still processing.'),{code:'AI_CACHE_WAIT'})
        await delay(1000,undefined,{signal})
      }
    }
    try{
      if(lease){
        const existing=await redis.get(key).catch(()=>null)
        if(existing!==null)return JSON.parse(existing)
      }
      const data=await read()
      if(data!=null&&seconds>0&&redis?.status==='ready'){
        const encoded=JSON.stringify(data)
        if(Buffer.byteLength(encoded)<=2*1024*1024){
          const save=redis.set(key,encoded,'EX',seconds).catch(()=>{})
          if(lease)await save
        }
      }
      return data
    }finally{
      if(lease)await redis.eval("if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end",1,lockKey,lease).catch(()=>{})
    }
  })().finally(() => inflight.delete(key))
  inflight.set(key, pending)
  return pending
}
