import {createReadStream} from 'node:fs'
import {readFile,stat} from 'node:fs/promises'
import path from 'node:path'
import {GetObjectCommand, HeadObjectCommand, GetBucketCorsCommand, PutBucketCorsCommand, PutObjectCommand, S3Client} from '@aws-sdk/client-s3'
import {getSignedUrl} from '@aws-sdk/s3-request-presigner'
import {baseURL,driver,root} from './config.mjs'

import {buildBuiltinIndex,mime} from './builtin-asset-index.mjs'

const client = driver === 'r2' ? new S3Client({region:'auto',
  endpoint:process.env.R2_ACCOUNT_ID?`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`:process.env.S3_ENDPOINT,
  credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID||process.env.S3_ACCESS_KEY_ID,
    secretAccessKey:process.env.R2_SECRET_ACCESS_KEY||process.env.S3_SECRET_ACCESS_KEY},
  forcePathStyle:true, requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'}) : undefined
const Bucket=process.env.R2_BUCKET||process.env.S3_BUCKET_NAME
const immutable='public, max-age=31536000, immutable'
let catalogPromise
const catalog = () => catalogPromise ??= readFile(path.join(root,'dist/.builtin-assets.json'),'utf8')
  .then(JSON.parse).catch(()=>buildBuiltinIndex(root))
export async function publishBuiltins({configureCors=false}={}){
  if(!client)throw new Error('Configure R2 storage before uploading built-in assets.')
  const {files,manifest}=await buildBuiltinIndex(root)
  if(configureCors){
    let rules=[]
    try {rules=(await client.send(new GetBucketCorsCommand({Bucket}))).CORSRules??[]}
    catch(error){if(error.name!=='NoSuchCORSConfiguration')throw error}
    const origins=[baseURL]
    const id='captainhub-builtin-asset-reads'
    if(!rules.some(rule=>rule.ID===id&&rule.AllowedOrigins.includes(baseURL))){
      await client.send(new PutBucketCorsCommand({Bucket,CORSConfiguration:{CORSRules:[
        ...rules.filter(rule=>rule.ID!==id),{ID:id,AllowedOrigins:origins,AllowedMethods:['GET','HEAD'],AllowedHeaders:['Range'],MaxAgeSeconds:3600},
      ]}}))
    }
  }
  const entries=Object.values(files)
  let uploaded=0
  for(let index=0;index<entries.length;index+=6){
    await Promise.all(entries.slice(index,index+6).map(async({key,file,type})=>{
      try {await client.send(new HeadObjectCommand({Bucket,Key:key}));return}
      catch(error){if(error.$metadata?.httpStatusCode!==404)throw error}
      await client.send(new PutObjectCommand({Bucket,Key:key,Body:createReadStream(path.join(root,file)),ContentLength:(await stat(path.join(root,file))).size,
        ContentType:type,CacheControl:immutable}))
      uploaded++
    }))
  }
  await client.send(new PutObjectCommand({Bucket,Key:manifest,Body:JSON.stringify({assets:entries.length}),ContentType:'application/json'}))
  return {assets:entries.length,uploaded}
}

let check, retryAt=0
const signed=new Map()
async function hasPublishedBuiltins(){
  if(!check||Date.now()>=retryAt){
    retryAt=Infinity
    check=catalog().then(({manifest})=>client.send(new HeadObjectCommand({Bucket,Key:manifest}),{abortSignal:AbortSignal.timeout(1600)}))
      .then(()=>true).catch(()=>{retryAt=Date.now()+60_000;return false})
  }
  return check
}
export async function serveBuiltinAsset(req,res,next){
  if(!['GET','HEAD'].includes(req.method)||!mime[path.extname(req.path).toLowerCase()])return next()
  let route
  try {route=decodeURIComponent(req.path)} catch {return next()}
  const {files}=await catalog()
  const asset=files[route]
  if(!asset)return next()
  if(!client||req.query.local==='1'||!await hasPublishedBuiltins())return res.sendFile(path.join(root,asset.file),{maxAge:'1d'})
  const id=asset.key+':'+req.method
  let link=signed.get(id)
  if(!link||link.expires<=Date.now()){
    const Command=req.method==='HEAD'?HeadObjectCommand:GetObjectCommand
    link={url:await getSignedUrl(client,new Command({Bucket,Key:asset.key}),{expiresIn:7200}),expires:Date.now()+3_600_000}
    signed.set(id,link)
  }
  res.set('Cache-Control','private, max-age=300').redirect(307,link.url)
}
