import { baseURL, secret, production } from './config.mjs'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'

export const postgres = /^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL)
const { PrismaClient } = postgres ? await import('../node_modules/.captainhub/postgres/index.js') : await import('@prisma/client')
export const db = new PrismaClient()
export const googleReady = Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
export const auth = betterAuth({
  database: prismaAdapter(db, { provider: postgres ? 'postgresql' : 'sqlite' }),
  baseURL,
  secret,
  emailAndPassword: { enabled: false },
  socialProviders: googleReady ? {google:{clientId:process.env.GOOGLE_CLIENT_ID.trim(),clientSecret:process.env.GOOGLE_CLIENT_SECRET.trim()}} : {},
  advanced: { useSecureCookies: production, ipAddress: { ipAddressHeaders: ['x-caption-client-ip'] } },
  rateLimit: { enabled: true },
  telemetry: { enabled: false },
})

