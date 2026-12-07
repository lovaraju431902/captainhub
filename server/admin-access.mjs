import { adminEmail } from './config.mjs'
import { db } from './db.mjs'

export const isAdminIdentity = user => Boolean(adminEmail && user.emailVerified && user.email?.toLowerCase() === adminEmail)

export async function hasAdminAccess(user, session) {
  if (!isAdminIdentity(user) || !session?.createdAt) return false
  const linked = await db.account.findFirst({
    where: { userId: user.id, providerId: 'google' },
    select: { createdAt: true },
  })
  return Boolean(linked && new Date(session.createdAt) >= linked.createdAt)
}
