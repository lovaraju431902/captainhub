import {cachedRead} from './read-cache.mjs'
import path from 'node:path'
import {createWriteStream} from 'node:fs'
import {copyFile} from 'node:fs/promises'
import {Readable,Transform} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {assetCategories,assetById,builtinAssets,rankAssets} from '../shared/asset-catalog.mjs'
import {root,maxUpload} from './config.mjs'
import {AppError} from './media.mjs'

const apiKey=process.env.PEXELS_API_KEY?.trim()
const pixabayKey=process.env.PIXABAY_API_KEY?.trim()
function pixabay(kind,params){
  return cachedRead('pixabay-stock',[kind,params],86400,async()=>{
    const url=new URL(kind==='video'?'/api/videos/':'/api/','https://pixabay.com')
    url.search=new URLSearchParams({key:pixabayKey,safesearch:'true',...params})
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000)})
    if(!response.ok)throw new AppError(502,'Pixabay stock media is temporarily unavailable.')
    return response.json()
  })
}
function pixabayItem(row,kind){
  const video=kind==='video'
  const rendition=video?[row.videos?.medium,row.videos?.small,row.videos?.tiny]
    .find(file=>file?.url&&file.size<=maxUpload):null
  const media=video?rendition?.url:row.largeImageURL||row.webformatURL
  if(!media||!Number.isInteger(row.id))return null
  return {id:'pixabay/'+kind+':'+row.id,category:video?'video':'png',
    name:row.tags?.slice(0,120)||('Pixabay '+kind),format:video?'MP4':'Image',
    durationMs:video?Math.round(row.duration*1000):undefined,source:row.pageURL,
    creator:row.user,provider:'Pixabay',media}
}
async function pexels(route,params){
  const url=new URL(route,'https://api.pexels.com')
  url.search=new URLSearchParams(params)
  const response=await fetch(url,{headers:{Authorization:apiKey},signal:AbortSignal.timeout(5000)})
  if(!response.ok)throw new AppError(502,'Stock media is temporarily unavailable.')
  return response.json()
}
function itemFrom(row,kind){
  const video=kind==='video'
  const files=video?(row.video_files??[]).filter(file=>file.file_type==='video/mp4'&&file.width>0&&file.width<=1920):[]
  const media=video?files.sort((a,b)=>b.width-a.width)[0]?.link:row.src?.large
  if(!media)return null
  const name=row.alt||new URL(row.url).pathname.split('/').filter(Boolean).at(-1).replace(/-\d+$/,'').replaceAll('-',' ')
  return {id:'stock/'+kind+':'+row.id,category:video?'video':'png',name,format:video?'MP4':'JPEG',
    durationMs:video?Math.round(row.duration*1000):undefined,source:row.url,provider:'Pexels',creator:video?row.user?.name:row.photographer,media}
}
export async function searchHub(q,{category,limit=30,offset=0}={}){
  const query=q.trim()
  if(!query)return []
  const count=Number(limit),start=Number(offset)
  if((!pixabayKey&&!apiKey)||category&&!['video','png'].includes(category))
    return rankAssets(builtinAssets,{q:query,category}).slice(start,start+count)
  const kinds=category?[category==='video'?'video':'photo']:['photo','video']
  const perPage=Math.ceil(count/kinds.length)
  const params={query:query.slice(0,180),per_page:perPage,page:Math.floor(start/count)+1}
  const results=await Promise.allSettled(kinds.map(async kind=>{
    const video=kind==='video'
    if(pixabayKey){
      try{
        const data=await pixabay(kind,{q:[...query].slice(0,100).join(''),per_page:Math.max(3,perPage),page:params.page,
          ...(video?{}:{image_type:'photo'})})
        if(data.hits.length||!apiKey)return data.hits.slice(0,perPage).map(row=>pixabayItem(row,kind)).filter(Boolean)
      }catch(error){if(!apiKey)throw error}
    }
    const data=await pexels(video?'/videos/search':'/v1/search',params)
    return (video?data.videos:data.photos).map(row=>itemFrom(row,kind)).filter(Boolean)
  }))
  const stock=results.flatMap(result=>result.status==='fulfilled'?result.value:[])
  return stock.length?stock.map(({media,...item})=>item):rankAssets(builtinAssets,{q:query,category}).slice(start,start+count)
}
export function hubCategories(){return assetCategories}
export async function findHubAsset(id){
  const builtin=assetById.get(id)
  if(builtin)return builtin
  const pixabayId=/^pixabay\/(photo|video):(\d+)$/.exec(id)
  if(pixabayId&&pixabayKey){
    const [,kind,number]=pixabayId
    const data=await pixabay(kind,{id:number})
    const row=data.hits.find(item=>String(item.id)===number)
    const item=row&&pixabayItem(row,kind)
    if(item)return item
  }
  const match=/^stock\/(photo|video):(\d+)$/.exec(id)
  if(!match||!apiKey)throw new AppError(404,'This media asset is unavailable.')
  const [,kind,number]=match
  const item=itemFrom(await pexels((kind==='video'?'/videos/videos/':'/v1/photos/')+number,{}),kind)
  if(!item)throw new AppError(404,'This media asset is unavailable.')
  return item
}
export async function copyHubMedia(item,output,limit=maxUpload){
  const builtin=assetById.get(item.id)
  if(builtin?.path){
    await copyFile(path.join(root,'public',builtin.path),output)
    return
  }
  if(!item.media)throw new AppError(404,'This media asset is unavailable.')
  const url=new URL(item.media)
  if(url.protocol!=='https:'||!['images.pexels.com','videos.pexels.com','cdn.pixabay.com','pixabay.com'].includes(url.hostname)||url.port||url.username||url.password)
    throw new AppError(422,'Unexpected stock media host.')
  const signal=AbortSignal.timeout(60_000)
  const response=await fetch(url,{redirect:'error',signal})
  if(!response.ok||!response.body)throw new AppError(502,'The stock provider could not provide this file.')
  if(Number(response.headers.get('content-length'))>limit)throw new AppError(422,'The stock file exceeds the editor upload limit.')
  let received=0
  await pipeline(Readable.fromWeb(response.body),new Transform({transform(chunk,_,done){
    received+=chunk.length
    done(received>limit?new AppError(422,'The stock file exceeds the editor upload limit.'):null,chunk)
  }}),createWriteStream(output),{signal})
}