import 'dotenv/config'
import {AsyncLocalStorage} from 'node:async_hooks'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import Groq from 'groq-sdk'
import OpenAI from 'openai'
import {z} from 'zod'
import {cachedRead} from './read-cache.mjs'

const toggle=z.enum(['true','false']).transform(value=>value==='true')
const config=z.object({
  AI_TRANSCRIPTION_PROVIDER:z.enum(['groq','openai','openrouter','local']).optional(),
  AI_CHAT_PROVIDER:z.enum(['openai','openrouter']).optional(),
  OPENROUTER_CHAT_MODEL:z.string().trim().min(1).default('openai/gpt-4.1-mini'),
  OPENROUTER_TRANSCRIPTION_MODEL:z.string().trim().min(1).default('openai/whisper-1'),
  AI_TRANSLATION_PROVIDER:z.literal('openai').default('openai'),
  AI_REFERENCE_PROVIDER:z.literal('openai').default('openai'),
  AI_ENABLE_FALLBACK:toggle.default(false),
  AI_ENABLE_CACHE:toggle.default(true),
  AI_MAX_RETRIES:z.coerce.number().int().min(0).max(5).default(3),
  AI_REQUEST_TIMEOUT_MS:z.coerce.number().int().min(1000).max(300000).default(120000),
  GROQ_TRANSCRIPTION_MODEL:z.string().trim().min(1).default('whisper-large-v3-turbo'),
  OPENAI_TRANSCRIPTION_MODEL:z.string().trim().min(1).default('whisper-1'),
  OPENAI_TRANSLATION_MODEL:z.string().trim().min(1).default('gpt-6-luna'),
  OPENAI_REFERENCE_MODEL:z.string().trim().min(1).default('gpt-6-luna'),
  AI_GROQ_USD_PER_HOUR:z.coerce.number().nonnegative().default(.04),
  AI_OPENAI_TRANSCRIPTION_USD_PER_MINUTE:z.coerce.number().nonnegative().optional(),
}).parse(Object.fromEntries(Object.entries(process.env).filter(([,value])=>value?.trim())))

const keys={groq:process.env.GROQ_API_KEY?.trim(),openai:process.env.OPENAI_API_KEY?.trim(),openrouter:process.env.OPENROUTER_API_KEY?.trim()}
const chatProvider=config.AI_CHAT_PROVIDER??(keys.openai?'openai':keys.openrouter?'openrouter':'openai')
export const aiOptions={
  provider:config.AI_TRANSCRIPTION_PROVIDER||(keys.groq?'groq':keys.openai?'openai':keys.openrouter?'openrouter':'local'),
  translation:config.OPENAI_TRANSLATION_MODEL,
  reference:config.OPENAI_REFERENCE_MODEL,
  openai:Boolean(keys[chatProvider]),
  directOpenAI:Boolean(keys.openai),
  fallback:config.AI_ENABLE_FALLBACK,
}
export const cloudSpeech=Boolean(keys[aiOptions.provider])
const clients={}
const openAITimedModel = /^(?:gpt-transcribe|gpt-4o(?:-mini)?-transcribe)(?:-|$)/.test(config.OPENAI_TRANSCRIPTION_MODEL)
  ? 'whisper-1' : config.OPENAI_TRANSCRIPTION_MODEL
const modelOf=provider=>provider==='groq'?config.GROQ_TRANSCRIPTION_MODEL:provider==='openrouter'?config.OPENROUTER_TRANSCRIPTION_MODEL:openAITimedModel
const clientOptions=apiKey=>({apiKey,timeout:config.AI_REQUEST_TIMEOUT_MS,maxRetries:0})
function client(provider){
  if(!keys[provider])throw new AIError(503,'Configure '+(provider==='groq'?'GROQ_API_KEY':provider==='openrouter'?'OPENROUTER_API_KEY':'OPENAI_API_KEY')+' on the server.')
  return clients[provider]??=(provider==='groq'?new Groq(clientOptions(keys.groq)):new OpenAI({...clientOptions(keys[provider]),...(provider==='openrouter'?{baseURL:'https://openrouter.ai/api/v1'}:{})}))
}

export class AIError extends Error {
  constructor(status,message,transient=false){super(message);this.status=status;this.transient=transient}
}
const digest=value=>createHash('sha256').update(value).digest('hex')
export async function mediaDigest(file){
  const hash=createHash('sha256')
  for await(const bytes of createReadStream(file))hash.update(bytes)
  return hash.digest('hex')
}
const memory=new Map()
const usageScope=new AsyncLocalStorage()
export const withAIUsage=(events,run)=>usageScope.run(events,run)
function usage(details){
  const {owner,projectId,...safe}=details
  const event=Object.fromEntries(Object.entries({projectId,...safe,createdAt:new Date().toISOString()}).filter(([,value])=>value!==undefined))
  usageScope.getStore()?.push(event)
  console.info(JSON.stringify({type:'ai-usage',...(owner?{user: digest(owner).slice(0,16)}:{}),...event}))
}

export async function aiCached(operation,owner,parts,run,{provider='openai',model,projectId,signal}={}){
  if(!config.AI_ENABLE_CACHE||!owner)return run()
  const key=digest(JSON.stringify([operation,owner,provider,model,...parts]))
  let called=false
  const value=await cachedRead('ai-v1',[key],86400,async()=>{
    const saved=memory.get(key)
    if(saved?.expires>Date.now())return saved.value
    called=true
    const value=await run()
    if(Buffer.byteLength(JSON.stringify(value))<1024*1024){
      if(memory.size>=32)memory.delete(memory.keys().next().value)
      memory.set(key,{expires:Date.now()+3600000,value})
    }
    return value
  },{exclusive:true,signal}).catch(error=>{
    if(error.code==='AI_CACHE_WAIT')throw new AIError(503,'This AI request is already processing. Try again shortly.')
    throw error
  })
  if(!called)usage({operation,owner,projectId,provider,model,cacheHit:true,success:true,estimatedCostUSD:0})
  return value
}

const retryable=error=>error.status===408||error.status===429||error.status>=500||
  ['APIConnectionError','APIConnectionTimeoutError'].includes(error.constructor.name)
async function providerRequest(context,send,signal){
  const started=Date.now()
  let retryCount=0
  try{
    while(true){
      signal?.throwIfAborted()
      try{
        const result=await send()
        const metadata=result.usage??{}
        const openAIRate=context.operation==='transcription'&&context.provider==='openai'?config.AI_OPENAI_TRANSCRIPTION_USD_PER_MINUTE:undefined
        const estimatedCostUSD=context.operation==='transcription'&&context.provider==='groq'&&context.model==='whisper-large-v3-turbo'
          ?Math.max(context.audioSeconds||0,10)*config.AI_GROQ_USD_PER_HOUR/3600:
          openAIRate!==undefined?context.audioSeconds*openAIRate/60:
          context.model==='gpt-6-luna'&&Number.isFinite(metadata.input_tokens??metadata.prompt_tokens)&&Number.isFinite(metadata.output_tokens??metadata.completion_tokens)
            ?((metadata.input_tokens??metadata.prompt_tokens)*.1+(metadata.output_tokens??metadata.completion_tokens)*.5)/1_000_000:undefined
        usage({...context,success:true,cacheHit:false,retryCount,durationMs:Date.now()-started,estimatedCostUSD,
          inputTokens:metadata.input_tokens??metadata.prompt_tokens,outputTokens:metadata.output_tokens??metadata.completion_tokens})
        return result
      }catch(error){
        if(error instanceof AIError||signal?.aborted)throw error
        const quota=['insufficient_quota','credit_balance_exhausted'].includes(error.code)
        const transient=!quota&&retryable(error)
        // A lost connection may have occurred after the server accepted the request.
        const retrySafe=error.status===429||error.status===503
        if(transient&&retrySafe&&retryCount<config.AI_MAX_RETRIES){
          const header=error.headers?.get?.('retry-after')
          const wait=header?(Number.isFinite(Number(header))?Number(header)*1000:Date.parse(header)-Date.now()):0
          if(!Number.isFinite(wait)||wait<=30000){
            await delay(Math.max(0,wait||0,400*2**retryCount+Math.random()*250),undefined,{signal})
            retryCount++
            continue
          }
        }
        if(quota)throw new AIError(503,'The AI provider account is out of credit.')
        if(error.status===401||error.status===403)throw new AIError(503,'The AI provider rejected its credentials or model permissions.')
        if(error.status>=400&&error.status<500&&!transient){
          const action = context.operation === 'transcription' ? 'transcription' : context.operation === 'translation' ? 'translation' : 'AI request'
          throw new AIError(422,`The AI provider rejected the ${action} (${context.model}). Check the model configuration and input.`)
        }
        throw new AIError(502,'The AI provider is busy or unreachable. Try again shortly.',transient)
      }
    }
  }catch(error){
    usage({...context,success:false,cacheHit:false,retryCount,durationMs:Date.now()-started})
    throw error
  }
}
const wordSchema=z.object({word:z.string().trim().min(1).max(300),start:z.number().nonnegative(),end:z.number().nonnegative(),
  confidence:z.number().min(0).max(1).optional()})
const segmentSchema=z.object({text:z.string(),start:z.number().nonnegative(),end:z.number().nonnegative()})
/** @typedef {{word:string,start:number,end:number,confidence?:number}} TranscriptWord */
/** @typedef {{id:number,text:string,start:number,end:number,words:TranscriptWord[]}} TranscriptSegment */
/** @typedef {{text:string,language?:string,duration:number,words:TranscriptWord[],segments:TranscriptSegment[],provider:'groq'|'openai',model:string}} TranscriptionResult */
/** @returns {TranscriptionResult} */
export function normalizeTranscript(result,provider,model,duration){
  if(typeof result?.text!=='string')throw new AIError(502,'The speech provider returned an invalid response.')
  const timed=(items,schema)=>Array.isArray(items)?items.flatMap(item=>{
    const checked=schema.safeParse(item)
    if(!checked.success||checked.data.start>=duration||checked.data.end<=checked.data.start)return []
    return [{...checked.data,end:Math.min(duration,checked.data.end)}]
  }).sort((a,b)=>a.start-b.start||a.end-b.end):[]
  const words=timed(result.words,wordSchema)
  const segments=timed(result.segments,segmentSchema).map((segment,id)=>({...segment,id,
    words:words.filter(word=>(word.start+word.end)/2>=segment.start&&(word.start+word.end)/2<segment.end)}))
  if(result.text.trim()&&!words.length)throw new AIError(502,'The speech provider returned no usable word timestamps.')
  return {text:result.text.trim(),language:typeof result.language==='string'?result.language:undefined,duration,words,segments,provider,model}
}

export function audioWindows(duration,silences=[],maxSeconds=600,tolerance=8){
  const windows=[]
  for(let start=0;start<duration;){
    let boundary=Math.min(duration,start+maxSeconds)
    if(boundary<duration){
      const quiet=silences.filter(point=>point>start+1&&point<duration&&point>=boundary-tolerance&&point<=boundary+tolerance)
        .sort((a,b)=>Math.abs(a-boundary)-Math.abs(b-boundary))
      if(quiet.length)boundary=quiet[0]
    }
    windows.push({start:Math.max(0,start-1),end:Math.min(duration,boundary+1),after:start,before:boundary})
    start=boundary
  }
  return windows
}

export async function timedSpeech(provider,audio,{audioSeconds,language,owner,projectId,signal,lyrics=false}){
  const model=modelOf(provider)
  const settings={model,response_format:'verbose_json',timestamp_granularities:['word','segment'],temperature:0,
    ...(/^[a-z]{2}$/.test(language??'')?{language}:{})}
  if (lyrics) settings.prompt = 'Transcribe only audible sung lyrics in the original languages. Keep repeated lines and choruses. Leave instrumental passages blank and do not guess missing words.'
  const inputAudio=provider==='openrouter'?{data:(await readFile(audio)).toString('base64'),format:'mp3'}:null
  const send = settings => inputAudio
    ? client(provider).post('/audio/transcriptions',{body:{...settings,input_audio:inputAudio},signal})
    : client(provider).audio.transcriptions.create({...settings,file:createReadStream(audio)},{signal})
  const raw=await providerRequest({provider,model,operation:'transcription',owner,projectId,audioSeconds},async()=>{
    try {
      return await send(settings)
    } catch (error) {
      if (provider!=='openai'||!settings.language||error.status!==400||error.code!=='unsupported_language') throw error
      signal?.throwIfAborted()
      const {language: ignoredLanguage,...autoDetectSettings}=settings
      return send(autoDetectSettings)
    }
  },signal)
  return normalizeTranscript(raw,provider,model,audioSeconds)
}

export const teluguSpeechModel = 'gpt-transcribe'
export function transcribeTelugu(audio,{audioSeconds,owner,projectId,signal,title,keywords}) {
  return providerRequest({provider:'openai',model:teluguSpeechModel,operation:'transcription',owner,projectId,audioSeconds},
    ()=>client('openai').audio.transcriptions.create({
      file:createReadStream(audio),model:teluguSpeechModel,languages:['te','en'],
      keywords,
      prompt:'Transcribe Telugu dialogue in Telugu script. Preserve spoken English words in Latin script. Do not translate. Return empty text for silence or music without speech. Use the following title only as a spelling reference for names or terms actually spoken. Never copy the title into the transcript. Title: '+JSON.stringify(title),
    },{signal}),signal)
}

export async function cachedSpeech(provider,owner,parts,run,projectId,signal){
  return aiCached('transcription',owner,parts,run,{provider,model:modelOf(provider),projectId,signal})
}

export function openAIChat(body,{operation='prompt',owner,projectId,signal}={}){
  const model=chatProvider==='openrouter'?config.OPENROUTER_CHAT_MODEL:body.model
  const options=chatProvider==='openai'&&model.startsWith('gpt-6')?{reasoning_effort:'none'}:{}
  return providerRequest({provider:chatProvider,model,operation,owner,projectId},
    ()=>client(chatProvider).chat.completions.create({...body,model,...options},{signal}),signal)
}
