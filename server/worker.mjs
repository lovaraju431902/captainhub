import './config.mjs'
import { db, postgres } from './db.mjs'

const concurrency = Number(process.env.WORKER_CONCURRENCY || 1)
if (!process.env.RABBITMQ_URL || !postgres) {
  throw new Error('Set RABBITMQ_URL and a PostgreSQL DATABASE_URL for the worker.')
}
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
  throw new Error('Set WORKER_CONCURRENCY to an integer from 1 to 16.')
}
const { consumeJobs } = await import('./queue.mjs')
const shutdown = new AbortController()
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => shutdown.abort())
try {
  await consumeJobs(process.env.WORKER_ROLE || 'render', concurrency, shutdown.signal)
} finally {
  await db.$disconnect()
}
