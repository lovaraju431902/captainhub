import { AppError } from './media.mjs'

export const retentionMs = 24 * 60 * 60 * 1000
export const projectOpen = (now = new Date()) => ({
  purgeStartedAt: null,
  OR: [{expiresAt:null},{expiresAt:{gt:now}}],
})

const slug = (text,fallback) => (text ?? '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,48) || fallback

// IDs keep projects distinct even when names match. Names are captured once.
export const projectPrefix = (project,name) =>
  `projects/${slug(name,'creator')}-${project.userId}/${slug(project.title,'reel')}-${project.id}`

export async function storagePrefixFor(client,project,name) {
  if (project.storagePrefix) return project.storagePrefix
  const prefix = projectPrefix(project,name)
  await client.project.updateMany({where:{id:project.id,storagePrefix:null,purgeStartedAt:null},data:{storagePrefix:prefix}})
  const saved = await client.project.findUnique({where:{id:project.id},select:{storagePrefix:true}})
  if (!saved?.storagePrefix) throw new AppError(410,'This project has expired.')
  return saved.storagePrefix
}

// Keep expiry claims and mutations serialized on the same database row.
export async function lockOpenProject(client,id) {
  const open = await client.project.updateMany({where:{id,...projectOpen()},data:{revision:{increment:0}}})
  if (!open.count) throw new AppError(410,'This project has expired.')
}
