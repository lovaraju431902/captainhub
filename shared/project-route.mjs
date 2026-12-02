const uuid = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
export const projectPagePattern = new RegExp(`^/[^/]+/project/(${uuid})/?$`, 'i')
const legacyProjectPattern = new RegExp(`^#project=(${uuid})$`, 'i')

export function projectIdFromLocation({ pathname, hash }) {
  return pathname.match(projectPagePattern)?.[1].toLowerCase() ||
    (/^\/(?:studio\/?|studio\.html)?$/.test(pathname) ? hash.match(legacyProjectPattern)?.[1].toLowerCase() : undefined)
}

export function projectPagePath(name, id) {
  const slug = name.normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'user'
  return `/${encodeURIComponent(slug === 'api' ? 'api-user' : slug)}/project/${id}`
}
