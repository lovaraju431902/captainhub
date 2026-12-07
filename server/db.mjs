import { baseURL, secret, production } from './config.mjs'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'

export const postgres = /^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL)
const { PrismaClient } = postgres ? await import('../node_modules/.captainhub/postgres/index.js') : await import('@prisma/client')
export const db = new PrismaClient()
export const googleReady = Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
const loopback = new Set(['127.0.0.1', 'localhost'])
const localLinkEmail = !production && !postgres && loopback.has(new URL(baseURL).hostname) &&
  loopback.has(process.env.HOST || '127.0.0.1') && process.env.LOCAL_GOOGLE_LINK_EMAIL?.trim().toLowerCase()
export const auth = betterAuth({
  database: prismaAdapter(db, { provider: postgres ? 'postgresql' : 'sqlite' }),
  baseURL,
  secret,
  onAPIError: { errorURL: baseURL + '/studio?action=account' },
  emailAndPassword: { enabled: false },
  ...(localLinkEmail && {
    // Local recovery still requires a verified email from Google. Keep the production linking policy.
    account: { accountLinking: { requireLocalEmailVerified: false } },
    databaseHooks: { account: { create: { before: async account => {
      if (account.providerId !== 'google') return
      const user = await db.user.findUnique({ where: { id: account.userId }, select: { email: true, emailVerified: true } })
      if (user && !user.emailVerified && user.email.toLowerCase() !== localLinkEmail) return false
    } } } },
  }),
  socialProviders: googleReady ? {google:{clientId:process.env.GOOGLE_CLIENT_ID.trim(),clientSecret:process.env.GOOGLE_CLIENT_SECRET.trim()}} : {},
  advanced: { useSecureCookies: production, ipAddress: { ipAddressHeaders: ['x-caption-client-ip'] } },
  rateLimit: { enabled: true },
  telemetry: { enabled: false },
})

