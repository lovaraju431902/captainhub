import { db } from './db.mjs'
import { AppError } from './media.mjs'

export async function timelineAssets(project, clips = []) {
  if (!clips.length) return new Map()
  const ids = [...new Set(clips.map(clip=>clip.assetId))]
  const assets = new Map((await db.projectAsset.findMany({
    where:{projectId:project.id,id:{in:ids}},
  })).map(asset=>[asset.id,asset]))
  for (const clip of clips) {
    const asset = assets.get(clip.assetId)
    if (!asset || asset.kind!==clip.kind || clip.end>project.durationMs ||
        clip.sourceStart+clip.end-clip.start>asset.durationMs) {
      throw new AppError(422,'A timeline clip is missing its source or extends past its available media.')
    }
  }
  return assets
}
