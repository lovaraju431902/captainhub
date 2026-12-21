import { db } from './db.mjs'
import { AppError } from './media.mjs'

export async function timelineAssets(project, clips = [], effects = []) {
  const layouts=effects.filter(effect=>effect.backgroundAssetId)
  const replacements=clips.flatMap(clip=>clip.replacementAssetId?[clip.replacementAssetId]:[])
  const ids=[...new Set([...clips.map(clip=>clip.assetId),...layouts.map(effect=>effect.backgroundAssetId),...replacements])]
  if(!ids.length)return new Map()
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
  for(const effect of layouts)if(assets.get(effect.backgroundAssetId)?.kind!=='video')throw new AppError(422,'The layout background video is missing.')
  if(replacements.some(id=>assets.get(id)?.kind!=='video'))throw new AppError(422,'The chroma replacement video is missing.')
  return assets
}
