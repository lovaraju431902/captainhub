import path from 'node:path'
import {createWriteStream} from 'node:fs'
import {copyFile} from 'node:fs/promises'
import {Readable,Transform} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {assetCategories,assetById,builtinAssets,rankAssets} from '../shared/asset-catalog.mjs'
import {root,maxUpload} from './config.mjs'
import {AppError} from './media.mjs'

const hub=process.env.ASSET_HUB_URL?new URL(process.env.ASSET_HUB_URL):null
if(hub&&!['http:','https:'].includes(hub.protocol))throw new Error('Set ASSET_HUB_URL to an HTTP or HTTPS URL.')

export async function searchHub(q,options={}){
  if(hub){
    try{
      const params=new URLSearchParams({q,limit:'30',...options})
      const response=await fetch(new URL('/api/assets?'+params,hub),{signal:AbortSignal.timeout(3500)})
      if(response.ok){
        const parsed=await response.json()
        if(Array.isArray(parsed.items))return parsed.items
      }
    } catch {}
  }
  const start=Number(options.offset)||0
  return rankAssets(builtinAssets,{q,...options}).slice(start,start+(Number(options.limit)||30))
}
export async function hubCategories(){
  if(hub)try{
    const response=await fetch(new URL('/api/assets?folders=1',hub),{signal:AbortSignal.timeout(2000)})
    const data=response.ok?await response.json():null
    if(Array.isArray(data?.categories))return data.categories
  } catch {}
  return assetCategories
}
export async function findHubAsset(id){
  const builtIn=assetById.get(id)
  if(builtIn)return builtIn
  if(hub){
    const response=await fetch(new URL('/api/assets?id='+encodeURIComponent(id),hub),{signal:AbortSignal.timeout(6000)})
    if(response.ok){
      const item=await response.json()
      if(item?.id===id)return item
    }
  }
  throw new AppError(404,'This library asset is unavailable.')
}
export async function copyHubMedia(item,output,limit=maxUpload){
  const builtin=assetById.get(item.id)
  if(builtin?.path){
    await copyFile(path.join(root,'public',builtin.path),output)
    return
  }
  if(!hub)throw new AppError(503,'The media library is unavailable.')
  const signal=AbortSignal.timeout(60_000)
  const options={redirect:'manual',signal}
  let response=await fetch(new URL('/api/media?id='+encodeURIComponent(item.id),hub),options)
  if(response.status===307){
    const destination=new URL(response.headers.get('location'),hub)
    if(destination.protocol!=='https:' || destination.hostname!=='res.cloudinary.com' || destination.port || destination.username || destination.password)
      throw new AppError(422,'The asset is not hosted on Cloudinary.')
    response=await fetch(destination,options)
  }
  if(!response.ok||!response.body)throw new AppError(422,'The library could not provide this file.')
  if(Number(response.headers.get('content-length'))>limit)throw new AppError(422,'The library file exceeds the editor upload limit.')
  let received=0
  await pipeline(Readable.fromWeb(response.body),new Transform({transform(chunk,_,done){
    received+=chunk.length
    done(received>limit?new AppError(422,'The library file exceeds the editor upload limit.'):null,chunk)
  }}),createWriteStream(output),{signal})
}
