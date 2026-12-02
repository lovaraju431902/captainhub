import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { cloudCaptions, localCaptions, localTelugu } from './config.mjs'
import { db } from './db.mjs'
import { download, remove, store } from './storage.mjs'
import { AppError, addCaptionAudio, burn, createForeground, inScratch, renderVideoEffects, transcribe, translate } from './media.mjs'
import { documentSchema, romanizedAudio, wordsFromText } from '../shared/captions.mjs'
import { usesForeground } from '../shared/styles.mjs'
import { captionSoundEvents, defaultCaptionSound } from '../shared/caption-sounds.mjs'

export const completedForeground = (projectId) => db.job.findFirst({
  where: { projectId, type: 'foreground', state: 'done' }, orderBy: { createdAt: 'desc' },
})

const leaseMs = 90_000
const maxAttempts = 3
export const availableJob = (now = new Date()) => ({
  OR: [{ state: 'queued' }, { state: 'running', leaseUntil: null }, { state: 'running', leaseUntil: { lte: now } }],
})
class LostLease extends Error {}

async function saveMedia(job, file, suffix, finish) {
  const { project } = job
  const key = `${project.userId}/${project.id}/${job.id}-${job.leaseToken}${suffix}.mp4`
  await store(key, file)
  try {
    await finish({ key })
  } catch (error) {
    // A connection error can leave the commit outcome unknown.
    if (error instanceof LostLease) await remove(key).catch(console.error)
    throw error
  }
}

async function execute(job, finish) {
  const project = job.project
  if (job.type === 'foreground') {
    await inScratch(async folder => {
      const input = path.join(folder, 'input.mp4')
      const output = path.join(folder, 'foreground.mp4')
      await download(project.mediaKey, input)
      await createForeground(input, output)
      await saveMedia(job, output, '-foreground', finish)
    })
    return
  }
  const { revision, trackId, target, language, replaceTrackId } = job.input
  const document = project.document
  let resultTrackId = job.type === 'translate' ? job.id : document.tracks[0].id
  let provider
  const active = document.tracks.find(track => track.id === trackId)
  if (project.revision !== revision || !active) throw new AppError(409, 'The project changed. Save it and run this action again.')
  if (job.type === 'translate') {
    const cues = await translate(active.cues, target.label, wordsFromText)
    document.tracks.push({ id: job.id, label: target.name, cues })
  } else {
    await inScratch(async folder => {
      const input = path.join(folder, 'input.mp4')
      await download(project.mediaKey, input)
      if (job.type === 'transcribe') {
        const generate = async local => {
          const { cues, romanizedCues } = await transcribe(input, folder, project, language, { local, romanize: local && Boolean(target) })
          if (target && !romanizedCues && cues.length > 300) throw new AppError(422, 'Automatic translation supports up to 300 cues. Generate captions in the spoken language first.')
          const translated = target && (romanizedCues || await translate(cues, target.label, wordsFromText))
          return { cues, translated, provider: local ? 'local' : 'cloud' }
        }
        const localTarget = !target || (language && romanizedAudio[target.name] === language)
        const preferLocal = !cloudCaptions || Boolean(localTarget && language === 'te' && localTelugu)
        const generated = await generate(preferLocal).catch(async error => {
          if (preferLocal || !localCaptions || !localTarget || !(error instanceof AppError) || error.status < 500) throw error
          try {
            return await generate(true)
          } catch (localError) {
            if (!(localError instanceof AppError)) throw localError
            throw new AppError(error.status, error.message + ' ' + localError.message)
          }
        })
        const { cues, translated } = generated
        provider = generated.provider
        document.tracks[0] = { ...document.tracks[0], cues }
        document.captionSound ??= defaultCaptionSound
        if (translated) {
          const replacement = document.tracks.findIndex(track => track.id === replaceTrackId)
          const generatedTrack = { id: replaceTrackId || job.id, label: target.name, cues: translated }
          if (replacement > 0) document.tracks[replacement] = { ...document.tracks[replacement], cues: translated }
          else document.tracks.push(generatedTrack)
          resultTrackId = generatedTrack.id
        }
        return
      }
      const output = path.join(folder, 'output.mp4')
      let foreground
      if (usesForeground(document.style)) {
        foreground = path.join(folder, 'foreground.mp4')
        const mask = await completedForeground(project.id)
        if (mask?.result?.key) await download(mask.result.key, foreground)
        else await createForeground(input, foreground)
      }
      const scene = await renderVideoEffects(input, folder, project, document.videoEffects, foreground)
      const sounds = document.style.hidden ? [] : captionSoundEvents(active.cues, document.captionSound, project.durationMs)
      const rendered = sounds.length ? path.join(folder, 'captioned.mp4') : output
      await burn(scene.input, rendered, folder, project, document.style, active.cues, scene.foreground)
      if (sounds.length) await addCaptionAudio(rendered, input, output, folder, sounds, project.durationMs)
      await saveMedia(job, output, '', finish)
    })
  }
  if (job.type === 'export') return
  const validated = documentSchema.safeParse(document)
  if (!validated.success) throw new AppError(422, 'The generated captions exceeded the editor limits.')
  await db.$transaction(async transaction => {
    await finish({ trackId: resultTrackId, ...(provider ? { provider } : {}) }, transaction)
    const saved = await transaction.project.updateMany({
      where: { id: project.id, revision },
      data: { document: validated.data, revision: { increment: 1 } },
    })
    if (!saved.count) throw new AppError(409, 'Edits were saved while this job ran. Run it again to apply the result.')
  })
}
export async function runJob(id, types) {
  const where = { id, type: { in: types }, ...availableJob() }
  const leaseToken = randomUUID()
  const claimed = await db.job.updateMany({
    where: { ...where, attempt: { lt: maxAttempts } },
    data: { state: 'running', error: null, attempt: { increment: 1 }, dispatchAfter: null, leaseToken, leaseUntil: new Date(Date.now() + leaseMs) },
  })
  if (!claimed.count) {
    await db.job.updateMany({
      where: { ...where, attempt: { gte: maxAttempts } },
      data: { state: 'failed', error: 'Processing was interrupted repeatedly. Run this action again.', leaseToken: null, leaseUntil: null },
    })
    return
  }
  const owned = () => ({ id, state: 'running', leaseToken, leaseUntil: { gt: new Date() } })
  const heartbeat = setInterval(() => {
    void db.job.updateMany({ where: owned(), data: { leaseUntil: new Date(Date.now() + leaseMs) } })
      .catch(error => console.error('Job heartbeat failed:', error.message))
  }, leaseMs / 3).unref()
  const finish = async (result, client = db) => {
    const finished = await client.job.updateMany({
      where: owned(), data: { state: 'done', result, leaseToken: null, leaseUntil: null },
    })
    if (!finished.count) throw new LostLease()
  }
  try {
    const job = await db.job.findFirst({ where: owned(), include: { project: true } })
    if (job) await execute(job, finish)
  } catch (error) {
    if (error instanceof LostLease) return
    if (!(error instanceof AppError)) console.error('Caption job failed:', error.stderr || error.message)
    await db.job.updateMany({
      where: owned(), data: { state: 'failed', leaseToken: null, leaseUntil: null,
        error: error instanceof AppError ? error.message : 'Processing failed. Check that the file format and service configuration are supported.' },
    })
  } finally {
    clearInterval(heartbeat)
  }
}

export const renderJobs = ['export', 'foreground']
export const captionJobs = ['transcribe', 'translate']
export function startWorker() {
  const tick = async () => {
    try {
      const job = await db.job.findFirst({ where: availableJob(), orderBy: { createdAt: 'asc' }, select: { id: true } })
      if (job) await runJob(job.id, [...renderJobs, ...captionJobs])
    } catch (error) {
      console.error('Queue unavailable:', error.message)
    } finally {
      setTimeout(tick, 800).unref()
    }
  }
  void tick()
}

