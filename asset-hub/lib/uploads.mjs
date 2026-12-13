import {createHash,randomUUID,timingSafeEqual} from 'node:crypto'
import {createWriteStream} from 'node:fs'
import {mkdir,rm} from 'node:fs/promises'
import path from 'node:path'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {catalogDb,catalogFolders,encodeAsset,saveAssets} from './catalog.mjs'

const maxSize=100*1024*1024
export const hubUploadDir=path.resolve(process.env.ASSET_HUB_UPLOAD_DIR||path.join(path.dirname(process.env.ASSET_HUB_DATABASE||'.data/catalog.sqlite'),'uploads'))
const image={kind:'png'}, audio={kind:'music'}, video={kind:'video'}, font={kind:'font'}
export const mediaTypes={
  '.png':{...image,mime:'image/png'},'.jpg':{...image,mime:'image/jpeg'},'.jpeg':{...image,mime:'image/jpeg'},'.webp':{...image,mime:'image/webp'},
  '.mp4':{...video,mime:'video/mp4'},'.mov':{...video,mime:'video/quicktime'},'.webm':{...video,mime:'video/webm'},
  '.mp3':{...audio,mime:'audio/mpeg'},'.wav':{...audio,mime:'audio/wav'},'.m4a':{...audio,mime:'audio/mp4'},'.ogg':{...audio,mime:'audio/ogg'},
  '.ttf':{...font,mime:'font/ttf'},'.otf':{...font,mime:'font/otf'},'.woff':{...font,mime:'font/woff'},'.woff2':{...font,mime:'font/woff2'},
}
const kinds=['png','video','green-screen','music','sfx','font','background']
const canonical={background:'png','green-screen':'video',sfx:'music'}
const slug=value=>value.toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,'').slice(0,48)
const hash=value=>createHash('sha256').update(value).digest()
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const field=(data,name,length=100)=>String(data.get(name)??'').trim().slice(0,length)
const list=(data,name)=>field(data,name,1000).split(',').map(value=>value.trim().replace(/^#/,'').slice(0,100)).filter(Boolean).slice(0,32)
let uploads=0

function matches(bytes,ext){
  const prefix=bytes.toString('ascii',0,4), brand=bytes.toString('ascii',4,8)
  if(ext==='.png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  if(ext==='.jpg'||ext==='.jpeg')return bytes[0]===255&&bytes[1]===216
  if(ext==='.webp'||ext==='.wav')return prefix==='RIFF'&&bytes.toString('ascii',8,12)===(ext==='.webp'?'WEBP':'WAVE')
  if(['.mov','.mp4','.m4a'].includes(ext))return brand==='ftyp'
  if(ext==='.ogg')return prefix==='OggS'
  if(ext==='.webm')return bytes.readUInt32BE(0)===0x1a45dfa3
  if(ext==='.mp3')return prefix.startsWith('ID3')||bytes[0]===255&&(bytes[1]&224)===224
  return ext==='.woff2'?prefix==='wOF2':ext==='.woff'?prefix==='wOFF':ext==='.otf'?prefix==='OTTO':bytes.readUInt32BE(0)===0x00010000
}

export async function manageAssets(request){
  const key=process.env.ASSET_HUB_WRITE_KEY?.trim()
  if(!key)return json({error:'Set ASSET_HUB_WRITE_KEY on the hub server to enable uploads.'},503)
  if(!timingSafeEqual(hash(request.headers.get('x-asset-hub-key')||''),hash(key)))return json({error:'Enter the hub management key.'},403)
  if(uploads>=2)return json({error:'Other uploads are processing. Try again shortly.'},429)
  const size=Number(request.headers.get('content-length'))
  if(!size||size>maxSize+65536)return json({error:'Choose a file under 100 MB.'},413)
  uploads++
  let output
  try{
    const data=await request.formData()
    const operation=field(data,'operation'),name=field(data,'name'),category=field(data,'category')
    const metadata=catalogFolders(),db=catalogDb()
    if(operation==='category'){
      const id=slug(name),kind=field(data,'kind')
      if(!id||!kinds.includes(kind))return json({error:'Enter a category name with English letters and choose a media type.'},422)
      if(metadata.categories.some(([existing])=>existing===id))return json({error:'That category already exists.'},409)
      db.prepare('INSERT INTO category VALUES (?,?,?)').run(id,name,kind)
      return json({id},201)
    }
    if(!metadata.categories.some(([id])=>id===category))return json({error:'Choose an existing category.'},422)
    if(operation==='folder'){
      if(!name)return json({error:'Enter a folder name.'},422)
      db.prepare('INSERT OR IGNORE INTO folder VALUES (?,?)').run(category,name)
      return json({folder:name},201)
    }
    const kind=metadata.kinds[category]??category
    const file=data.get('file'),extension=typeof file==='object'&&file?path.extname(file.name||'').toLowerCase():''
    const type=mediaTypes[extension]
    if(operation!=='upload'||!name||!type||type.kind!==(canonical[kind]??kind)||file.size<12||file.size>maxSize||
      (kind==='font'&&file.size>1024*1024)||!matches(Buffer.from(await file.slice(0,12).arrayBuffer()),extension))
      return json({error:'Choose a valid file for this category and enter its name. Fonts must be under 1 MB.'},422)
    const folder=field(data,'folder')||'Uploads'
    const id=randomUUID(),uploadKey=id+extension
    await mkdir(hubUploadDir,{recursive:true})
    output=path.join(hubUploadDir,uploadKey)
    await pipeline(Readable.fromWeb(file.stream()),createWriteStream(output,{flags:'wx'}),{signal:request.signal})
    const item={id:category+'/'+id,category,kind,folder,name,uploadKey,teluguish:field(data,'teluguish'),
      aliases:list(data,'aliases'),tags:list(data,'tags'),emotions:list(data,'emotions'),format:extension.slice(1).toUpperCase()}
    saveAssets(db,[item])
    output=undefined
    return json(encodeAsset(item),201)
  } catch{
    if(output)await rm(output,{force:true}).catch(()=>{})
    return json({error:'The change could not be saved. Try again.'},500)
  } finally{uploads--}
}
