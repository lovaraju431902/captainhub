import { createReadStream, createWriteStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { mkdir, copyFile, readdir, stat, unlink } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import path from 'node:path'
import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import { driver, runtime } from './config.mjs'

const env = process.env
const bucket = env.R2_BUCKET || env.S3_BUCKET_NAME
const endpoint = env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : env.S3_ENDPOINT
const accessKeyId = env.R2_ACCESS_KEY_ID || env.S3_ACCESS_KEY_ID
const secretAccessKey = env.R2_SECRET_ACCESS_KEY || env.S3_SECRET_ACCESS_KEY
if (driver === 'r2' && (!/^https:\/\/[a-f\d]{32}\.r2\.cloudflarestorage\.com\/?$/i.test(endpoint || '') ||
    !accessKeyId || !secretAccessKey || !bucket)) throw new Error('Set the Cloudflare R2 endpoint, access keys and bucket name.')
const encryptionKey = env.R2_SSEC_KEY
if (driver === 'r2' && encryptionKey && !/^[a-f\d]{64}$/i.test(encryptionKey)) {
  throw new Error('R2_SSEC_KEY must contain 64 hexadecimal characters.')
}
const keyBytes = driver === 'r2' && encryptionKey ? Buffer.from(encryptionKey, 'hex') : null
const encryption = keyBytes ? {
  SSECustomerAlgorithm: 'AES256',
  SSECustomerKey: keyBytes.toString('base64'),
  SSECustomerKeyMD5: createHash('md5').update(keyBytes).digest('base64'),
} : {}
const client = driver === 'r2' ? new S3Client({
  region: 'auto',
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
}) : null
const objectPath = key => path.join(runtime, 'objects', key)
const object = key => ({ Bucket: bucket, Key: key })
async function hasLocalObject(key) {
  try { return (await stat(objectPath(key))).isFile() }
  catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}
export async function store(key, file, contentType = 'video/mp4') {
  if (client) {
    await client.send(new PutObjectCommand({
      ...object(key), ...encryption, Body: createReadStream(file), ContentType: contentType, ContentLength: (await stat(file)).size,
    }))
    return
  }
  const target = objectPath(key)
  await mkdir(path.dirname(target), { recursive: true })
  await copyFile(file, target)
}
export async function remove(key) {
  if (client) await client.send(new DeleteObjectCommand(object(key)))
  await unlink(objectPath(key)).catch(error => { if (error.code !== 'ENOENT') throw error })
}

export async function listProjectObjects(prefix) {
  const keys = new Set()
  if (client) {
    let token
    do {
      const page = await client.send(new ListObjectsV2Command({Bucket:bucket,Prefix:prefix+'/',ContinuationToken:token}))
      for (const entry of page.Contents ?? []) if (entry.Key) keys.add(entry.Key)
      token = page.NextContinuationToken
    } while (token)
  }
  // Local media may predate a switch to R2.
  const directory = objectPath(prefix)
  const walk = async (folder,keyPrefix) => {
    const entries = await readdir(folder,{withFileTypes:true}).catch(error=>{
      if (error.code !== 'ENOENT') throw error
      return []
    })
    for (const entry of entries) {
      const key = keyPrefix+'/'+entry.name
      if (entry.isDirectory()) await walk(path.join(folder,entry.name),key)
      else if (entry.isFile()) keys.add(key)
    }
  }
  await walk(directory,prefix)
  return keys
}
export async function download(key, file, signal) {
  signal?.throwIfAborted()
  if (!client || await hasLocalObject(key)) return copyFile(objectPath(key), file)
  const { Body } = await client.send(new GetObjectCommand({ ...object(key), ...encryption }), { abortSignal: signal })
  await pipeline(Body, createWriteStream(file), { signal })
}

export async function serve(req, res, key, contentType = 'video/mp4') {
  res.type(contentType)
  res.set({ 'Cache-Control': 'private, no-store', 'Accept-Ranges': 'bytes' })
  const range = req.headers.range
  if (range && !/^bytes=(\d+-\d*|-\d+)$/.test(range)) return res.sendStatus(416)
  if (!client || await hasLocalObject(key)) return res.sendFile(objectPath(key), { cacheControl: false, dotfiles: 'allow' })
  const controller = new AbortController()
  const disconnected = () => controller.abort()
  const deadline = setTimeout(()=>controller.abort(),20_000)
  res.once('close',disconnected)
  try {
    const { Body, ContentRange, ContentLength } = await client.send(new GetObjectCommand({ ...object(key), ...encryption, Range: range }), {abortSignal:controller.signal})
    clearTimeout(deadline)
    if (ContentRange) res.status(206).set('Content-Range', ContentRange)
    res.set('Content-Length', String(ContentLength))
    await pipeline(Body, res)
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 416 && !res.headersSent) return res.sendStatus(416)
    if (controller.signal.aborted && !res.destroyed && !res.headersSent) return res.sendStatus(504)
    if (!res.destroyed) throw error
  } finally {
    clearTimeout(deadline)
    res.off('close',disconnected)
  }
}

