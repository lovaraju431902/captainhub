import {createReadStream,existsSync} from 'node:fs'
import {readFile,stat} from 'node:fs/promises'
import {Readable} from 'node:stream'
import path from 'node:path'
import {decodeSoundPcm,importedSound,soundSamples,soundSampleRate} from '../../../../shared/caption-sounds.mjs'
import {hubUploadDir,mediaTypes} from '../../../lib/uploads.mjs'
import {findAsset,cloudAssetUrl} from '../../../lib/catalog.mjs'

export const dynamic='force-dynamic'
export const runtime='nodejs'
const cache={'Cache-Control':'public, max-age=300, stale-while-revalidate=86400'}
const types={'.mp4':'video/mp4','.webp':'image/webp','.png':'image/png','.wav':'audio/wav','.ttf':'font/ttf','.otf':'font/otf','.woff2':'font/woff2'}
const cwd=process.cwd()
const root=path.resolve(process.env.CAPTAINHUB_MEDIA_ROOT||(existsSync(path.join(cwd,'asset-hub','package.json'))?cwd:path.join(cwd,'..')))
function wave(samples){
  const bytes=Buffer.alloc(44+samples.length*2)
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8)
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22)
  bytes.writeUInt32LE(soundSampleRate,24);bytes.writeUInt32LE(soundSampleRate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34)
  bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40)
  for(let i=0;i<samples.length;i++)bytes.writeInt16LE(Math.round(Math.min(1,Math.max(-1,samples[i]))*32767),44+i*2)
  return bytes
}
export async function GET(request){
  const params=new URL(request.url).searchParams
  const item=findAsset(params.get('id')??'')
  if(!item)return new Response('Asset unavailable',{status:404})
  const cloud=cloudAssetUrl(item,params.has('preview'))
  if(cloud)return new Response(null,{status:307,headers:{...cache,Location:cloud}})
  if(item.cloudinaryId)return new Response('Cloudinary is not configured',{status:503})
  if(item.category==='sfx'&&!item.uploadKey){
    const samples=importedSound(item.engineId)?decodeSoundPcm(await readFile(path.join(root,'public/caption-audio',item.engineId+'.pcm'))):soundSamples(item.engineId)
    return new Response(wave(samples),{headers:{...cache,'Content-Type':'audio/wav'}})
  }
  const source=params.has('preview')?(item.preview||item.path):item.path
  if(!source&&!item.uploadKey)return new Response('This is an editor preset',{status:404})
  if(!item.uploadKey&&process.env.CAPTAINHUB_MEDIA_ORIGIN)return new Response(null,{status:307,headers:{...cache,Location:new URL(source,process.env.CAPTAINHUB_MEDIA_ORIGIN).href}})
  const file=item.uploadKey?path.join(hubUploadDir,item.uploadKey):source.startsWith('/builtin-fonts/')?path.join(root,'fonts',decodeURIComponent(source.split('/').pop())):path.join(root,'public',source)
  try{
    const {size}=await stat(file)
    const headers={...cache,'Content-Type':mediaTypes[path.extname(file)]?.mime??types[path.extname(file)]??'application/octet-stream','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'}
    const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range')??'')
    if(!range)return new Response(Readable.toWeb(createReadStream(file)),{headers:{...headers,'Content-Length':String(size)}})
    const start=Number(range[1]),end=Math.min(size-1,range[2]?Number(range[2]):size-1)
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    return new Response(Readable.toWeb(createReadStream(file,{start,end})),{status:206,headers:{...headers,'Content-Range':`bytes ${start}-${end}/${size}`,
      'Content-Length':String(end-start+1)}})
  } catch{return new Response('Asset missing',{status:404})}
}
