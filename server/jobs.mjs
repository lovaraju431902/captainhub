import path from 'node:path'
import { cloudCaptions, localCaptions, localTelugu } from './config.mjs'
import { db } from './db.mjs'
import { download, remove, store } from './storage.mjs'
import { AppError, burn, createForeground, inScratch, renderVideoEffects, transcribe, translate } from './media.mjs'
import { documentSchema, romanizedAudio, wordsFromText } from '../shared/captions.mjs'
import { usesForeground } from '../shared/styles.mjs'

export const completedForeground = (projectId) => db.job.findFirst({
  where: { projectId, type: 'foreground', state: 'done' }, orderBy: { createdAt: 'desc' },
})

async function execute(job, jobResult) {
  const project = job.project
  if (job.type === 'foreground') {
    await inScratch(async folder => {
      const input = path.join(folder, 'input.mp4')
      const output = path.join(folder, 'foreground.mp4')
      const key = `${project.userId}/${project.id}/${job.id}-foreground.mp4`
      await download(project.mediaKey, input)
      await createForeground(input, output)
      try {
        await store(key, output)
        await jobResult({ key })
      } catch (error) {
        await remove(key).catch(console.error)
        throw error
      }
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
      await burn(scene.input, output, folder, project, document.style, active.cues, scene.foreground)
      const key = `${project.userId}/${project.id}/${job.id}.mp4`
      try {
        await store(key, output)
        await jobResult({ key })
      } catch (error) {
        await remove(key).catch(console.error)
        throw error
      }
    })
  }
  if (job.type === 'export') return
  const validated = documentSchema.safeParse(document)
  if (!validated.success) throw new AppError(422, 'The generated captions exceeded the editor limits.')
  await db.$transaction(async transaction => {
    const saved = await transaction.project.updateMany({
      where: { id: project.id, revision },
      data: { document: validated.data, revision: { increment: 1 } },
    })
    if (!saved.count) throw new AppError(409, 'Edits were saved while this job ran. Run it again to apply the result.')
    await transaction.job.update({
      where: { id: job.id },
      data: { state: 'done', result: { trackId: resultTrackId, ...(provider ? { provider } : {}) } },
    })
  })
}
export async function startWorker() {
  // The SQLite deployment runs one application process. Interrupted jobs need an explicit retry.
  await db.job.updateMany({ where: { state: 'running' }, data: { state: 'failed', error: 'The server restarted. Run this action again.' } })
  const tick = async () => {
    try {
      const job = await db.job.findFirst({ where: { state: 'queued' }, orderBy: { createdAt: 'asc' }, include: { project: true } })
      if (!job) return
      await db.job.update({ where: { id: job.id }, data: { state: 'running' } })
      try {
        await execute(job, result => db.job.update({ where: { id: job.id }, data: { state: 'done', result } }))
      } catch (error) {
        if (!(error instanceof AppError)) console.error('Caption job failed:', error.stderr || error.message)
        await db.job.update({
          where: { id: job.id },
          data: { state: 'failed', error: error instanceof AppError ? error.message : 'Processing failed. Check that the file format and service configuration are supported.' },
        })
      }
    } catch (error) {
      console.error('Queue unavailable:', error.message)
    } finally {
      setTimeout(tick, 800).unref()
    }
  }
  void tick()
}

