import { baseURL, secret, production } from './config.mjs'
import { PrismaClient } from '@prisma/client'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'

export const db = new PrismaClient()
export const auth = betterAuth({
  database: prismaAdapter(db, { provider: 'sqlite' }),
  baseURL,
  secret,
  emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
  advanced: { useSecureCookies: production, ipAddress: { ipAddressHeaders: ['x-caption-client-ip'] } },
  rateLimit: { enabled: true },
  telemetry: { enabled: false },
})

