import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {test} from 'node:test'

Object.assign(process.env,{GROQ_API_KEY:'mock-groq-key',OPENAI_API_KEY:'mock-openai-key',AI_TRANSCRIPTION_PROVIDER:'groq',
  GROQ_TRANSCRIPTION_MODEL:'whisper-large-v3-turbo',OPENAI_TRANSCRIPTION_MODEL:'gpt-transcribe',OPENAI_TRANSLATION_MODEL:'gpt-6-luna',AI_ENABLE_CACHE:'true',AI_MAX_RETRIES:'1'})
delete process.env.REDIS_URL
const requests=[]
let rejected
globalThis.fetch=async(input,init)=>{
  const request=new Request(input,init)
  requests.push(request)
  if(rejected){
    const status=rejected
    rejected=undefined
    return Response.json({error:{message:'mock error'}},{status,headers:{'retry-after':'0'}})
  }
  if(request.url.endsWith('/audio/transcriptions')){
    assert.match(request.url,/audio\/transcriptions$/)
    const form=await request.formData()
    assert.deepEqual(form.getAll('timestamp_granularities[]'),['word','segment'])
    assert.equal(form.get('response_format'),'verbose_json')
    if (request.url.includes('api.openai.com')) assert.equal(form.get('model'),'whisper-1')
    assert.equal(form.get('temperature'),'0')
    const language=form.get('language')
    if (form.has('prompt')) assert.match(form.get('prompt'), /repeated lines and choruses/)
    const words=language==='en'?['Hello','today.']:language==='te'?['oka','professor','తెలుసా?']:['హలో','today.']
    return Response.json({language:language||'te',text:words.join(' '),words:words.map((word,i)=>({word,start:i*.2,end:i*.2+.19})),
      segments:[{start:0,end:1,text:words.join(' ')}]})
  }
  assert.match(request.url,/api.openai.com\/v1\/chat\/completions$/)
  const body=await request.json()
  assert.equal(body.model,'gpt-6-luna')
  assert.equal(body.reasoning_effort,'none')
  if (body.response_format?.type==='json_object') assert.ok(body.messages.some(message=>/json/i.test(message.content)))
  const data=JSON.parse(body.messages.at(-1).content)
  const output=data.cues?[...data.cues].reverse().map(cue=>({id:cue.id,text:cue.text==='ఒక ప్రొఫెసర్'?'oka professor':'ela unnaru?'})):{sample:'Caption style'}
  return Response.json({choices:[{message:{content:JSON.stringify(Array.isArray(output)?{translations:output}:output)}}],
    usage:{prompt_tokens:40,completion_tokens:20}})
}
const {aiCached,audioWindows,normalizeTranscript,openAIChat,timedSpeech}=await import('../server/ai.mjs')
const {translate,usableSpeech}=await import('../server/media.mjs')
const {regroupCues}=await import('../shared/caption-grouping.mjs')
const {cueText,fromSrt,makeCue,romanizedAudio,toSrt,toVtt,wordsFromText}=await import('../shared/captions.mjs')

test('Groq timed Telugu, English and mixed speech request format',async()=>{
  const folder=await mkdtemp(path.join(tmpdir(),'captainhub-ai-test-'))
  try{
    const file=path.join(folder,'audio.mp3')
    await writeFile(file,'Mock audio fixture')
    for(const language of ['te','en',undefined]){
      const result=await timedSpeech('groq',file,{audioSeconds:1,language,owner:'mock-user'})
      assert.equal(result.language,language||'te')
      assert.equal(result.provider,'groq')
      assert.equal(result.words[1].start,.2)
      assert.deepEqual(result.words,result.segments[0].words)
    }
    rejected=429
    const time=requests.length
    await timedSpeech('groq',file,{audioSeconds:1,language:'te'})
    assert.equal(requests.length,time+2)
    rejected=401
    await assert.rejects(timedSpeech('groq',file,{audioSeconds:1}),/rejected its credentials/)
    assert.equal(requests.length,time+3)
  }finally{await rm(folder,{recursive:true,force:true})}
})
test('large audio windows split near silence with bounded overlap',()=>{
  assert.deepEqual(audioWindows(900,[597,608]),[{start:0,end:598,after:0,before:597},{start:596,end:900,after:597,before:900}])
})
test('transcript validation keeps measured, sorted times and rejects missing timings',()=>{
  const result=normalizeTranscript({text:'one two',words:[{word:'two',start:.65,end:1.2},{word:'one',start:.135,end:.6},
    {word:'invalid',start:-1,end:0}]},'groq','model',1)
  assert.deepEqual(result.words,[{word:'one',start:.135,end:.6},{word:'two',start:.65,end:1}])
  assert.throws(()=>normalizeTranscript({text:'Some speech',words:[]},'groq','model',1),/word timestamps/)
  assert.equal(normalizeTranscript({text:''},'groq','model',1).words.length,0)
})
test('translation preserves cue identities and timing and supports Tenglish',async()=>{
  const cues=[makeCue('ఒక ప్రొఫెసర్',300,1200),makeCue('ఎలా ఉన్నారు?',1450,2200)]
  const translated=await translate(cues,'Tenglish',wordsFromText,{romanized:'te',sameLanguage:true,owner:'translation-test'})
  assert.deepEqual(translated.map(({id,start,end})=>({id,start,end})),cues.map(({id,start,end})=>({id,start,end})))
  assert.equal(translated[0].words.map(word=>word.text).join(' '),'oka professor')
  assert.equal(translated[1].words[0].start,1450)
  assert.match(toSrt(translated),/00:00:00,300 --> 00:00:01,200/)
  assert.match(toVtt(translated),/^WEBVTT\n\n00:00:00\.300 --> 00:00:01\.200/)
})
test('local caption grouping respects spoken word boundaries and timings',()=>{
  const source=makeCue('one two three four five',100,1500)
  source.words.forEach((word,index)=>Object.assign(word,{start:100+index*225,end:290+index*225}))
  const groups=regroupCues([source],2000,{words:2,chars:16,minimum:250,maximum:1500})
  assert.deepEqual(groups.map(cue=>cue.words.length),[2,2,1])
  assert.deepEqual(groups.flatMap(cue=>cue.words),source.words)
  assert.equal(groups.at(-1).end,1250)
})
test('AI cache reuses identical successful results, deduplicates work and isolates tenants',async()=>{
  let calls=0
  const work=()=>openAIChat({model:'gpt-6-luna',messages:[{role:'user',content:'{}'}]}).then(()=>++calls)
  const options={model:'gpt-6-luna'}
  assert.deepEqual(await Promise.all([aiCached('reference','owner-a',['same'],work,options),aiCached('reference','owner-a',['same'],work,options)]),[1,1])
  assert.equal(await aiCached('reference','owner-a',['same'],work,options),1)
  assert.equal(await aiCached('reference','owner-b',['same'],work,options),2)
})


test('OpenAI caption generation uses a timestamp-compatible model for Tamil and other languages',async()=>{
  for (const language of ['ta','te','es']) {
    const result=await timedSpeech('openai',new URL(import.meta.url),{audioSeconds:1,language})
    assert.equal(result.language,language)
    assert.equal(result.words[0].start,0)
  }
  assert.equal(romanizedAudio.Tanglish,'ta')
})

test('SRT imports preserve multilingual text and accept adjacent numbered cues',()=>{
  const cues=fromSrt('\ufeff1\r00:00:00,100-->00:00:01,200\r<i>தமிழ்</i>\r2\r00:00:01.300 --> 00:00:02.400\rతెలుగు')
  assert.deepEqual(cues.map(cue=>[cue.start,cue.end,cueText(cue)]),[[100,1200,'தமிழ்'],[1300,2400,'తెలుగు']])
})
test('song lyrics keep choruses with word timestamps and reject character loops',async()=>{
  const chorus=Array.from({length:5},()=>['Sing','again']).flat();
  assert.equal(usableSpeech(chorus),false);
  assert.equal(usableSpeech(chorus,true),true);
  assert.equal(usableSpeech(['aaaaaaaaaaaaaaaa'],true),false);
  const result=await timedSpeech('openai',new URL(import.meta.url),{audioSeconds:1,language:'te',lyrics:true});
  assert.equal(result.language,'te');
  assert.equal(result.words[1].start,.2);
});

test('first Telugu captions use Golden Punch, Suguna and Feather Rise',async()=>{
  const {teluguCaptionTransitions,withTeluguCaptionDefault}=await import('../server/telugu-caption-defaults.mjs')
  const {defaultStyle}=await import('../shared/styles.mjs')
  const {documentSchema}=await import('../shared/captions.mjs')
  const original={style:{...defaultStyle},tracks:[{id:'original',label:'Original',cues:[]}]}
  assert.equal(withTeluguCaptionDefault(original,'ta'),original)
  const custom={...original,style:{...defaultStyle,font:'Arial'}}
  assert.equal(withTeluguCaptionDefault(custom,'te'),custom)
  const styled=withTeluguCaptionDefault(original,'Telugu')
  assert.equal(styled.style.preset,'golden-punch')
  assert.equal(styled.style.font,'Suguna')
  const [cue]=teluguCaptionTransitions([makeCue('తెలుగు',100,1200)])
  styled.tracks=[{...original.tracks[0],cues:[cue]}]
  assert.equal(cue.transitions.wordEffect,'letter-feather')
  assert.ok(documentSchema.safeParse(styled).success)
  assert.equal(withTeluguCaptionDefault(styled,'te'),styled)
})
