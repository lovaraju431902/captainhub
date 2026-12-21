import { mkdir } from 'node:fs/promises'
import {isBackgroundEffect} from '../shared/background-effects.mjs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import {AIError, cloudSpeech, withAIUsage} from './ai.mjs'
import { foregroundMaskVersion } from './config.mjs'
import { db } from './db.mjs'
import { refundJobCredits } from './billing.mjs'
import { download, remove, store } from './storage.mjs'
import { AppError, addCaptionAudio, appendThumbnail, burn, createForeground, inScratch, renderTimelineVideo, renderVideoEffects, transcribe, translate } from './media.mjs'
import { timelineAssets } from './project-assets.mjs'
import {regionalLanguages} from '../shared/regional.mjs'
import { documentSchema, romanizedAudio, wordsFromText } from '../shared/captions.mjs'
import { usesAnimatedStyle, trackUsesForeground } from '../shared/styles.mjs'
import { captionSoundEvents, defaultCaptionSound, randomCaptionClips, soundEffectEvents } from '../shared/caption-sounds.mjs'
import { audioGain } from '../shared/audio-mix.mjs'
import { hasBehindOverlays } from '../shared/overlay-motion.mjs'
import { hasVoiceEffects } from '../shared/voice-effects.mjs'
import { hasCanvasArtwork } from '../shared/canvas-backgrounds.mjs'
import { retentionMs, storagePrefixFor } from './project-storage.mjs'
import {syncLayoutSounds} from '../shared/layout-sounds.mjs'
import { usesVideoMatte } from '../shared/video-backdrops.mjs'
import {teluguCaptionTransitions, withTeluguCaptionDefault} from './telugu-caption-defaults.mjs'

export const foregroundJob = (projectId, states = ['done'], client = db, version = foregroundMaskVersion) => client.job.findFirst({
  where: { projectId, type: 'foreground', input: { equals: { maskVersion: version } }, state: { in: states } },
  orderBy: { createdAt: 'desc' },
})

const leaseMs = 5 * 60_000
const heartbeatMs = 25_000
const maxAttempts = 3
export const availableJob = (now = new Date()) => ({
  OR: [{ state: 'queued' }, { state: 'running', leaseUntil: null }, { state: 'running', leaseUntil: { lte: now } }],
})
class LostLease extends Error {}

async function saveMedia(job, file, suffix, finish) {
  const { project } = job
  const prefix = project.storagePrefix || await storagePrefixFor(db,project,project.user.name)
  const key = `${prefix}/${suffix ? 'foreground' : 'exports'}/${job.id}-${job.leaseToken}${suffix}.mp4`
  await store(key, file)
  try {
    await finish({ key },db,job.type==='export')
  } catch (error) {
    // A connection error can leave the commit outcome unknown.
    if (error instanceof LostLease) await remove(key).catch(console.error)
    throw error
  }
}

async function execute(job, finish, publish, signal, aiUsage) {
  const project = job.project
  if (job.type === 'foreground') {
    await inScratch(async folder => {
      const input = path.join(folder, 'input.mp4')
      const output = path.join(folder, 'foreground.mp4')
      await download(project.mediaKey, input, signal)
      await createForeground(input, output, signal)
      await saveMedia(job, output, '-foreground', finish)
    })
    return
  }
  const { revision, trackId, target, replaceTrackId } = job.input
  const romanized = target && Object.hasOwn(romanizedAudio, target.name) ? romanizedAudio[target.name] : undefined
  const language = job.input.language || (!cloudSpeech ? romanized : undefined)
  const document = project.document
  let resultTrackId = job.type === 'translate' ? job.id : document.tracks[0].id
  let provider,sourceTranscript
  const active = document.tracks.find(track => track.id === trackId)
  if (project.revision !== revision || !active) throw new AppError(409, 'The project changed. Save it and run this action again.')
  if (job.type === 'translate') {
    const cues = await translate(active.cues, target.label, wordsFromText, {romanized,owner:project.userId,projectId:project.id,signal})
    document.tracks.push({ id: job.id, label: target.name, cues })
  } else {
    await inScratch(async folder => {
      const input = path.join(folder, 'input.mp4')
      if (job.type === 'export') publish('source', 1)
      await download(project.mediaKey, input, signal)
      if (job.type === 'transcribe') {
        const {cues,romanizedCues,provider:usedProvider,snapshot,language:detected}=await transcribe(input,folder,project,language,
          {local:!cloudSpeech,romanize:!cloudSpeech&&Boolean(romanized),lyrics:job.input.mode==='lyrics',signal})
        provider=usedProvider
        sourceTranscript=snapshot
        const languageName=regionalLanguages.find(([code])=>code===romanized)?.[1]?.toLowerCase()
        const sameLanguage=Boolean(romanized&&(romanized===language||(detected&&[romanized,languageName].includes(detected.toLowerCase()))))
        if (target && !romanizedCues && cues.length > 300) throw new AppError(422, 'Automatic translation supports up to 300 cues. Generate captions in the spoken language first.')
        const translated = target && (romanizedCues || await translate(cues, target.label, wordsFromText, {romanized, sameLanguage,owner:project.userId,projectId:project.id,signal}))
        const styled = withTeluguCaptionDefault(document, language || detected)
        const teluguDefault = job.input.teluguDefault || styled !== document
        document.style = styled.style
        document.tracks[0] = { ...document.tracks[0], cues:teluguDefault ? teluguCaptionTransitions(cues) : cues }
        document.soundEffects=randomCaptionClips(translated||cues,project.durationMs,document.captionSound||defaultCaptionSound,document.soundEffects)
        document.captionSound={...(document.captionSound||defaultCaptionSound),id:'none'}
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
      const mix=document.audioMix
      const original=audioGain(mix?.original), master=audioGain(mix?.master), effectsGain=audioGain(mix?.effects)
      const sync=document.captionSound
      const synced=document.style.hidden || (sync?.id==='local' && !document.localSound) ? [] : captionSoundEvents(active.cues,sync,project.durationMs)
      const sounds = master && effectsGain ? [...synced,...soundEffectEvents(syncLayoutSounds(document))]
        .filter(event=>event.ms<project.durationMs).sort((a,b)=>a.ms-b.ms).map(event=>({...event,gain:event.gain*effectsGain})) : []
      const clips=(document.timelineMedia ?? []).map(clip=>({...clip,gain:audioGain(clip,clip.kind==='video'?0:100)*audioGain(mix?.[clip.kind])}))
        .filter(clip=>clip.kind==='video'||(master&&clip.gain))
      const effects = document.videoEffects?.filter(clip => clip.start < project.durationMs) || []
      const assets=await timelineAssets(project,clips,effects)
      const files=new Map()
      for (const asset of assets.values()) {
        const file=path.join(folder,asset.id+(asset.kind==='music'?'.m4a':'.mp4'))
        await download(asset.key,file,signal)
        files.set(asset.id,file)
      }
      const media=clips.map(clip=>({...clip,file:files.get(clip.assetId),replacementFile:files.get(clip.replacementAssetId)}))
      const inserts=media.filter(clip=>clip.kind==='video')
      const main = document.thumbnail ? path.join(folder,'main.mp4') : output
      const hasMix = original!==1 || master!==1 || Boolean(sounds.length || media.some(clip=>clip.gain)) || hasVoiceEffects(document.voiceEffects)
      const rendered = hasMix ? path.join(folder, 'rendered.mp4') : main
      const fast = job.input.renderMode === 'fast'
      const foregroundNeeded = effects.some(isBackgroundEffect) || usesVideoMatte(inserts) || !fast && (hasBehindOverlays(document.canvas) || trackUsesForeground(document.style,active.cues))
      const captionsNeeded = !fast && (hasCanvasArtwork(document.canvas) || (active.cues.length && usesAnimatedStyle(document.style, active.cues)))
      const effectsStart = foregroundNeeded ? 17 : 6
      const captionStart = effects.length || inserts.length ? (captionsNeeded ? 47 : 65) : effectsStart
      const encodeStart = captionsNeeded ? 75 : captionStart
      const ranges = { effects: [effectsStart, captionStart], captions: [captionStart, encodeStart], encoding: [encodeStart, 96] }
      const report = (stage, fraction) => {
        const [start, end] = ranges[stage]
        publish(stage, start + (end - start) * Math.max(0, Math.min(1, fraction)))
      }
      let foreground
      if (foregroundNeeded) {
        publish('foreground', 6)
        foreground = path.join(folder, 'foreground.mp4')
        const mask = await foregroundJob(project.id)
        if (mask?.result?.key) await download(mask.result.key, foreground, signal)
        else await createForeground(input, foreground, signal)
      }
      const hasBoth = effects.length && inserts.length
      const scene = await renderVideoEffects(input, folder, project, effects, foreground,
        (stage,fraction)=>report(stage,hasBoth ? fraction*.5 : fraction), signal,job.input.resolution,files)
      const lowerLayers=document.canvas?.overlays?.filter(layer=>layer.belowVideo)??[]
      const upperCanvas=lowerLayers.length ? {...document.canvas,overlays:document.canvas.overlays.filter(layer=>!layer.belowVideo)} : document.canvas
      let layeredInput=scene.input
      if(lowerLayers.length&&!fast){
        const layerFolder=path.join(folder,'lower-overlays')
        await mkdir(layerFolder,{recursive:true})
        layeredInput=path.join(layerFolder,'composited.mp4')
        await burn(scene.input,layeredInput,layerFolder,project,document.style,[],undefined,()=>{},job.input.resolution,signal,
          {overlays:lowerLayers,overlayGroups:document.canvas.overlayGroups},job.input.renderMode)
      }
      const composite = await renderTimelineVideo(layeredInput,scene.foreground,folder,project,inserts,job.input.resolution,
        (stage,fraction)=>report(stage,hasBoth ? .5+fraction*.5 : fraction),signal)
      await burn(composite.input, rendered, folder, project, document.style, active.cues, composite.foreground, report, job.input.resolution, signal, upperCanvas,job.input.renderMode)
      if (hasMix) {
        publish('audio', 97)
        await addCaptionAudio(rendered, input, main, folder, sounds, project.durationMs, signal,
          {clips:media,original,master,localSound:document.localSound,voiceEffects:document.voiceEffects})
      }
      if (document.thumbnail) {
        publish('thumbnail',97)
        await appendThumbnail(main,output,folder,document.thumbnail,signal)
      }
      signal?.throwIfAborted()
      publish('storage', 98)
      await saveMedia(job, output, '', finish)
    })
  }
  if (job.type === 'export') return
  const validated = documentSchema.safeParse(document)
  if (!validated.success) throw new AppError(422, 'The generated captions exceeded the editor limits.')
  await db.$transaction(async transaction => {
    await finish({trackId:resultTrackId,...(provider?{provider}:{}),...(sourceTranscript?{sourceTranscript}:{}),...(aiUsage.length?{aiUsage}:{})},transaction)
    const saved = await transaction.project.updateMany({
      where: { id: project.id, revision },
      data: { document: validated.data, revision: { increment: 1 } },
    })
    if (!saved.count) throw new AppError(409, 'Edits were saved while this job ran. Run it again to apply the result.')
  }, { maxWait: 10000, timeout: 20000 })
}
export async function runJob(id, types) {
  const where = { id, type: { in: types }, ...availableJob() }
  const leaseToken = randomUUID()
  const claimed = await db.job.updateMany({
    where: { ...where, attempt: { lt: maxAttempts } },
    data: { state: 'running', error: null, attempt: { increment: 1 }, dispatchAfter: null, leaseToken, leaseUntil: new Date(Date.now() + leaseMs) },
  })
  if (!claimed.count) {
    await db.$transaction(async tx=>{
    const failed=await tx.job.updateMany({
      where: { ...where, attempt: { gte: maxAttempts } },
      data: { state: 'failed', error: 'Processing was interrupted repeatedly. Run this action again.', leaseToken: null, leaseUntil: null },
    })
    if (failed.count) await refundJobCredits(tx,id)
    }, { maxWait: 10000, timeout: 20000 })
    return
  }
  const owned = () => ({ id, state: 'running', leaseToken, leaseUntil: { gt: new Date() } })
  const startedAt = new Date().toISOString()
  let progress
  let baseline
  let msPerPercent
  let lastUpdate = 0
  let writes = Promise.resolve()
  const publish = (stage, percent) => {
    const now = Date.now()
    const next = Math.max(progress?.percent ?? 0, Math.round(percent))
    if (stage === progress?.stage && (next === progress.percent || now - lastUpdate < 900)) return
    if (stage !== progress?.stage) {
      baseline = { percent: next, at: now }
      msPerPercent = undefined
    }
    const gained = next - baseline.percent
    const measuredMs = now - baseline.at
    if (gained >= 2 && measuredMs >= 2000) {
      const sample = measuredMs / gained
      msPerPercent = msPerPercent === undefined ? sample : msPerPercent * .65 + sample * .35
      baseline = { percent: next, at: now }
    }
    lastUpdate = now
    const etaMs = msPerPercent === undefined ? undefined : Math.round(msPerPercent * (100 - next))
    progress = { stage, percent: next, startedAt, ...(etaMs === undefined ? {} : { etaMs, estimatedAt: now }) }
    const snapshot = progress
    writes = writes.then(() => db.job.updateMany({ where: owned(), data: { result: { progress: snapshot } } }))
      .catch(error => console.error('Could not persist export progress:', error.message))
  }
  let renewing = false
  const heartbeat = setInterval(async () => {
    if (renewing) return
    renewing = true
    try {
      await db.job.updateMany({ where: owned(), data: { leaseUntil: new Date(Date.now() + leaseMs) } })
    } catch (error) {
      console.error('Job heartbeat failed:', error.message)
    } finally {
      renewing = false
    }
  }, heartbeatMs).unref()
  const cancellation = types.includes('export') ? new AbortController() : null
  let cancellationCheck
  const finish = async (result, client = db, startRetention = false) => {
    await writes
    if (progress) result = { ...result, progress: { stage: 'done', percent: 100, startedAt } }
    const finalize = async tx=>{
      const finished = await tx.job.updateMany({
        where: owned(), data: { state: 'done', result, leaseToken: null, leaseUntil: null },
      })
      if (!finished.count) throw new LostLease()
      if (startRetention) await tx.project.updateMany({
        where:{jobs:{some:{id}},expiresAt:null},data:{expiresAt:new Date(Date.now()+retentionMs)},
      })
    }
    if (startRetention) await client.$transaction(finalize)
    else await finalize(client)
  }
  const aiUsage=[]
  try {
    const job = await db.job.findFirst({ where: owned(), include: { project:{include:{user:{select:{name:true}}}} } })
    if (job && cancellation) {
      let checking = false
      let checkAfter = 0
      cancellationCheck = setInterval(async () => {
        if (checking || cancellation.signal.aborted || Date.now() < checkAfter) return
        checking = true
        try {
          if (!await db.job.findFirst({ where: owned(), select: { id: true } })) cancellation.abort(new LostLease())
        } catch (error) {
          checkAfter = Date.now() + 10_000
          console.error('Could not check export cancellation:', error.message)
        } finally {
          checking = false
        }
      }, 2000).unref()
    }
    if (job) await withAIUsage(aiUsage,()=>execute(job,finish,publish,cancellation?.signal,aiUsage))
  } catch (error) {
    if (error instanceof LostLease || cancellation?.signal.aborted) return
    if (!(error instanceof AppError || error instanceof AIError)) console.error('Caption job failed:', error.stderr || error.message)
    await writes
    const exportErrors = {
      source: 'The source video could not be loaded. Check that it plays in the editor, then try again.',
      foreground: 'Foreground detection failed. Try again or choose a template that keeps captions in front.',
      effects: 'The video effects could not be rendered. Try again, or temporarily remove the effects.',
      captions: 'The animated captions could not be rendered. Try again or choose another template.',
      encoding: 'The video could not be encoded. Try again after checking the render worker.',
      audio: 'Caption sounds could not be mixed. Try again or turn caption sounds off.',
      thumbnail: 'The end thumbnail could not be rendered. Try replacing the image.',
      storage: 'The rendered video could not be saved. Check your storage connection and try again.',
    }
    await db.$transaction(async tx=>{
    const failed=await tx.job.updateMany({
      where: owned(), data: { state: 'failed', leaseToken: null, leaseUntil: null,...(aiUsage.length?{result:{aiUsage}}:{}),
        error: error instanceof AppError || error instanceof AIError ? error.message : exportErrors[progress?.stage] || 'Processing failed. Check that the file format and service configuration are supported.' },
    })
    if (failed.count) await refundJobCredits(tx,id)
    }, { maxWait: 10000, timeout: 20000 })
  } finally {
    clearInterval(cancellationCheck)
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

