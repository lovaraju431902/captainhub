import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const runtime = path.join(root, '.studio')
export const production = process.env.NODE_ENV === 'production'
export const baseURL = new URL(process.env.BETTER_AUTH_URL || 'http://127.0.0.1:3000').origin
export const adminEmail = (process.env.ADMIN_EMAIL ?? 'lovarajuk431902@gmail.com').trim().toLowerCase()
export const secret = process.env.BETTER_AUTH_SECRET || (production ? '' : randomBytes(32).toString('hex'))
export const driver = process.env.STORAGE_DRIVER || (production ? 'r2' : 'local')
export const maxUpload = 150 * 1024 * 1024
export const maxDuration = 15 * 60 * 1000
export const cloudCaptions = Boolean(process.env.OPENAI_API_KEY?.trim())
const whisperExecutable = process.env.WHISPER_CLI_PATH
const whisperModel = process.env.WHISPER_MODEL_PATH
export const localCaptions = whisperExecutable && whisperModel &&
  existsSync(path.resolve(root, whisperExecutable)) && existsSync(path.resolve(root, whisperModel))
  ? { executable: path.resolve(root, whisperExecutable), model: path.resolve(root, whisperModel) }
  : undefined
const teluguModel = process.env.TELUGU_MODEL_PATH
const teluguTokens = process.env.TELUGU_TOKENS_PATH
export const localTelugu = teluguModel && teluguTokens &&
  existsSync(path.resolve(root, teluguModel)) && existsSync(path.resolve(root, teluguTokens))
  ? { model: path.resolve(root, teluguModel), tokens: path.resolve(root, teluguTokens) }
  : undefined
const foregroundModelPath = path.resolve(root, process.env.PERSON_SEGMENTATION_MODEL_PATH || 'models/pphumanseg/person.onnx')
export const foregroundModel = existsSync(foregroundModelPath) ? foregroundModelPath : undefined
export const foregroundMaskVersion = 'person-v2'
export const previousForegroundMaskVersion = 'person-v1'
process.env.DATABASE_URL ||= 'file:./studio.db'

if (!secret || secret.length < 32) throw new Error('Set BETTER_AUTH_SECRET to at least 32 characters.')
if (production && !baseURL.startsWith('https://')) throw new Error('Set BETTER_AUTH_URL to the public HTTPS origin.')
if (!['local', 'r2'].includes(driver) || (production && driver !== 'r2')) throw new Error('Set STORAGE_DRIVER to r2 in production.')

