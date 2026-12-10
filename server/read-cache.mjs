import Redis from 'ioredis'
import { createHash } from 'node:crypto'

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

export async function cachedRead(namespace, parts, seconds, read) {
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
    const data = await read()
    if (data != null && seconds > 0 && redis?.status === 'ready') {
      const encoded = JSON.stringify(data)
      if (Buffer.byteLength(encoded) <= 2 * 1024 * 1024) void redis.set(key, encoded, 'EX', seconds).catch(() => {})
    }
    return data
  })().finally(() => inflight.delete(key))
  inflight.set(key, pending)
  return pending
}
