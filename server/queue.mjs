import amqp from 'amqplib'
import Redis from 'ioredis'
import { setTimeout as pause } from 'node:timers/promises'
import { db } from './db.mjs'
import { availableJob, captionJobs, renderJobs, runJob } from './jobs.mjs'

const prefix = process.env.QUEUE_PREFIX || 'captainhub'
const queues = [
  { name: prefix + '.render', types: renderJobs, role: 'render' },
  { name: prefix + '.captions', types: captionJobs, role: 'captions' },
]
const dispatchWindow = 10 * 60_000

function brokerURL() {
  const url = new URL(process.env.RABBITMQ_URL)
  if (!url.searchParams.has('heartbeat')) url.searchParams.set('heartbeat', '30')
  return url.toString()
}

async function withBroker(task) {
  const connection = await amqp.connect(brokerURL(), { timeout: 10_000 })
  connection.on('error', error => console.error('RabbitMQ:', error.message))
  try {
    await task(connection)
  } finally {
    await connection.close().catch(() => {})
  }
}

async function declare(channel, queue) {
  await channel.assertQueue(queue.name, {
    durable: true,
    arguments: { 'x-queue-type': 'quorum', 'x-consumer-timeout': 8 * 60 * 60_000 },
  })
}

async function retry(label, task, signal) {
  while (!signal?.aborted) {
    try {
      await withBroker(task)
    } catch (error) {
      console.error(label + ':', error.message)
    }
    await pause(3000, undefined, { signal }).catch(error => {
      if (!signal?.aborted) throw error
    })
  }
}

export function dispatchJobs() {
  const redis = new Redis(process.env.REDIS_URL, {
    enableOfflineQueue: false, maxRetriesPerRequest: 0, commandTimeout: 5000,
  })
  redis.on('error', error => console.error('Redis:', error.message))
  return retry('Queue publisher unavailable', async connection => {
    const channel = await connection.createConfirmChannel()
    let open = true
    let returned = false
    channel.on('error', error => console.error('Queue publisher:', error.message))
    channel.once('close', () => { open = false })
    channel.on('return', () => { returned = true })
    for (const queue of queues) await declare(channel, queue)

    while (open) {
      const now = new Date()
      const jobs = await db.job.findMany({
        where: { AND: [availableJob(now), { OR: [{ dispatchAfter: null }, { dispatchAfter: { lte: now } }] }] },
        orderBy: [{ dispatchAfter: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
        select: { id: true, type: true },
        take: 64,
      })
      for (const job of jobs) {
        const queue = queues.find(item => item.types.includes(job.type))
        if (!queue || !await redis.set(prefix + ':dispatch:' + job.id, '1', 'PX', 12_000, 'NX')) continue
        returned = false
        channel.sendToQueue(queue.name, Buffer.from(job.id), {
          persistent: true, mandatory: true, messageId: job.id, expiration: String(dispatchWindow),
        })
        await channel.waitForConfirms()
        if (returned) throw new Error('Job queue does not exist.')
        await db.job.updateMany({
          where: { id: job.id, ...availableJob(now) },
          data: { dispatchAfter: new Date(Date.now() + dispatchWindow) },
        })
      }
      await pause(1000)
    }
  })
}

export function consumeJobs(role, concurrency, signal) {
  const queue = queues.find(item => item.role === role)
  if (!queue) throw new Error('Set WORKER_ROLE to render or captions.')
  return retry('Queue consumer unavailable', async connection => {
    const channel = await connection.createChannel()
    channel.on('error', error => console.error('Queue consumer:', error.message))
    let open = true
    const closed = new Promise(resolve => channel.once('close', () => { open = false; resolve() }))
    const running = new Set()
    await declare(channel, queue)
    await channel.prefetch(concurrency)
    const handle = async message => {
      if (!message) {
        await channel.close().catch(() => {})
        return
      }
      try {
        await runJob(message.content.toString(), queue.types)
        if (open) channel.ack(message)
      } catch (error) {
        console.error('Queue delivery failed:', error.message)
        await pause(3000)
        if (open) channel.nack(message, false, true)
      }
    }
    const { consumerTag } = await channel.consume(queue.name, message => {
      const work = handle(message)
      running.add(work)
      void work.then(() => running.delete(work), () => running.delete(work))
    })
    console.log('Consuming ' + queue.name)
    let stop
    const stopped = new Promise(resolve => {
      stop = resolve
      if (signal.aborted) resolve()
      else signal.addEventListener('abort', stop, { once: true })
    })
    try {
      await Promise.race([closed, stopped])
      if (open && signal.aborted) await channel.cancel(consumerTag).catch(() => {})
      await Promise.allSettled(running)
    } finally {
      signal.removeEventListener('abort', stop)
    }
  }, signal)
}
