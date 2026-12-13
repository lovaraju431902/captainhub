import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {test} from 'node:test'

const temp=await mkdtemp(path.join(tmpdir(),'captainhub-hub-'))
Object.assign(process.env,{ASSET_HUB_DATABASE:path.join(temp,'catalog.sqlite'),ASSET_HUB_WRITE_KEY:'fixture-admin-key'})
const {POST}=await import('../app/api/manage/route.js')
const {GET:assets}=await import('../app/api/assets/route.js')
const {GET:media}=await import('../app/api/media/route.js')
const {catalogDb}=await import('../lib/catalog.mjs')
async function manage(fields,key='fixture-admin-key'){
  const form=new FormData()
  for(const [field,value] of Object.entries(fields))form.append(field,value)
  const request=new Request('http://localhost/api/manage',{method:'POST',body:form})
  return POST(new Request(request,{headers:{'x-asset-hub-key':key,'content-type':request.headers.get('content-type'),
    'content-length':String((await request.clone().arrayBuffer()).byteLength)}}))
}
test('public catalog finds uploads by Telugu aliases and preserves empty folders',async()=>{
  try{
    assert.equal((await manage({operation:'category',name:'Farm memes',kind:'png'},'wrong')).status,403)
    assert.equal((await manage({operation:'category',name:'Farm memes',kind:'png'})).status,201)
    assert.equal((await manage({operation:'folder',category:'farm-memes',name:'Birds'})).status,201)
    const folders=async()=>(await assets(new Request('http://localhost/api/assets?folders=1')).json()).folders
    assert.equal((await folders()).find(folder=>folder.folder==='Birds')?.count,0)
    const png=await readFile(new URL('../../public/asset-library/hen-kodi.png',import.meta.url))
    const body={operation:'upload',category:'farm-memes',folder:'Birds',name:'Farm hen',teluguish:'Kodi',aliases:'కోడి,chicken',
      tags:'funny,animal',emotions:'playful',file:new File([png],'hen.png',{type:'image/png'})}
    const uploaded=await manage(body)
    assert.equal(uploaded.status,201)
    const item=await uploaded.json()
    const list=await assets(new Request('http://localhost/api/assets?category=farm-memes&q='+encodeURIComponent('కోడి'))).json()
    assert.equal(list.items[0].id,item.id)
    assert.equal((await folders()).find(folder=>folder.folder==='Birds')?.count,1)
    const file=await media(new Request('http://localhost'+item.media,{headers:{Range:'bytes=0-11'}}))
    assert.equal(file.status,206)
    assert.deepEqual(Buffer.from(await file.arrayBuffer()),png.subarray(0,12))
  } finally {
    catalogDb().close()
    await rm(temp,{recursive:true,force:true})
  }
})
