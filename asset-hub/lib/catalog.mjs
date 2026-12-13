import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import path from 'node:path'
import {assetCategories,assetCategoryIds,builtinAssets,normalizeAssetText,rankAssets} from '../../shared/asset-catalog.mjs'

const stateKey=Symbol.for('captainhub.assetHub')
const dbFile=path.resolve(process.env.ASSET_HUB_DATABASE||'.data/catalog.sqlite')
export function catalogDb(){
  if(globalThis[stateKey])return globalThis[stateKey]
  mkdirSync(path.dirname(dbFile),{recursive:true})
  const db=new DatabaseSync(dbFile)
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS asset(id TEXT PRIMARY KEY, category TEXT NOT NULL, folder TEXT NOT NULL, record TEXT NOT NULL, builtin INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS asset_folder ON asset(category,folder);
    CREATE TABLE IF NOT EXISTS category(id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS folder(category TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY(category,name));
    CREATE VIRTUAL TABLE IF NOT EXISTS asset_terms USING fts5(id UNINDEXED, terms, tokenize='unicode61');`)
  saveAssets(db,builtinAssets,true)
  return globalThis[stateKey]=db
}

export function saveAssets(db,assets,builtin=false){
  const update=db.prepare('INSERT OR REPLACE INTO asset VALUES (?,?,?,?,?)')
  const clear=db.prepare('DELETE FROM asset_terms WHERE id=?')
  const insert=db.prepare('INSERT INTO asset_terms(id,terms) VALUES (?,?)')
  db.exec('BEGIN')
  try {
    if(builtin){
      db.exec('DELETE FROM asset_terms WHERE id IN (SELECT id FROM asset WHERE builtin=1); DELETE FROM asset WHERE builtin=1;')
    }
    for(const item of assets){
      update.run(item.id,item.category,item.folder,JSON.stringify(item),builtin?1:0)
      clear.run(item.id)
      insert.run(item.id,normalizeAssetText([item.name,item.teluguish,item.folder,...item.aliases,...item.tags,...item.emotions].join(' ')))
    }
    db.exec('COMMIT')
  } catch(error) {db.exec('ROLLBACK');throw error}
}

const fromRow=row=>JSON.parse(row.record)
const cloudName=()=>process.env.CLOUDINARY_CLOUD_NAME?.match(/^[a-zA-Z0-9_-]+$/)?.[0]
export function cloudAssetUrl(item,preview=false){
  const cloud=cloudName()
  if(!cloud||!item.cloudinaryId)return
  const resource=['video','music','green-screen','sfx'].includes(item.category)?'video':item.category==='font'?'raw':'image'
  const id=item.cloudinaryId.split('/').map(encodeURIComponent).join('/')
  const transform=preview?(resource==='video'?'so_0,w_420,c_limit,q_auto/':resource==='image'?'w_420,c_limit,f_auto,q_auto/':''):''
  return 'https://res.cloudinary.com/'+cloud+'/'+resource+'/upload/'+transform+id+(preview&&resource==='video'?'.jpg':'')
}
export function encodeAsset(item){
  if(!item)return null
  const isMedia=Boolean(item.path||item.cloudinaryId||item.uploadKey||item.category==='sfx')
  return {...item,media:isMedia?'/api/media?id='+encodeURIComponent(item.id):undefined,
    preview:item.preview||item.cloudinaryId&&['png','video','green-screen'].includes(item.category)
      ?'/api/media?preview=1&id='+encodeURIComponent(item.id):undefined}
}
export function findAsset(id){
  const row=catalogDb().prepare('SELECT record FROM asset WHERE id=?').get(id)
  return row?fromRow(row):null
}
export function queryAssets({q='',category='',folder='',emotion='',offset=0,limit=36}={}){
  const db=catalogDb()
  const clauses=[],params=[]
  if(category){clauses.push('a.category=?');params.push(category)}
  if(folder){clauses.push('a.folder=?');params.push(folder)}
  const where=clauses.length?' WHERE '+clauses.join(' AND '):''
  const terms=normalizeAssetText(q).split(' ').filter(term=>term.length>1&&!/^\d+$/.test(term)).slice(0,18)
  const search=terms.map(term=>'"'+term+'"*').join(' OR ')
  const candidates=search?db.prepare('SELECT a.record FROM asset_terms JOIN asset a ON a.id=asset_terms.id'+
    (where?where+' AND ':' WHERE ')+'asset_terms MATCH ? ORDER BY bm25(asset_terms) LIMIT 600').all(...params,search):
    db.prepare('SELECT a.record FROM asset a'+where+' ORDER BY a.builtin DESC,a.rowid').all(...params)
  const assets=rankAssets(candidates.map(fromRow),{q,emotion})
  return {items:assets.slice(offset,offset+limit).map(encodeAsset),total:assets.length,next:offset+limit<assets.length?offset+limit:null}
}
export function catalogFolders(){
  const db=catalogDb()
  const custom=db.prepare('SELECT id,name,kind FROM category ORDER BY name').all()
  return {categories:[...assetCategories,...custom.map(({id,name})=>[id,name])],
    kinds:Object.fromEntries(custom.map(({id,kind})=>[id,kind])),
    folders:db.prepare(`SELECT names.category,names.folder,COUNT(asset.id) AS count
      FROM (SELECT category,name AS folder FROM folder UNION SELECT category,folder FROM asset) names
      LEFT JOIN asset ON asset.category=names.category AND asset.folder=names.folder GROUP BY names.category,names.folder ORDER BY names.category,names.folder`).all()}

}

export function importManifest(file){
  const raw=JSON.parse(readFileSync(file,'utf8'))
  if(!Array.isArray(raw)||raw.length>10000)throw new Error('Use an array of up to 10,000 assets.')
  const assets=raw.map(item=>{
    if(!assetCategoryIds.has(item.category)||!/^[-a-z0-9]+$/.test(item.slug??'')||
      !/^[\w-]+(?:\/[\w.-]+)+$/.test(item.cloudinaryId??'')||item.cloudinaryId.split('/').includes('..')||
      !item.name?.trim()||!item.folder?.trim()||!item.format?.trim()||
      builtinAssets.some(entry=>entry.id===item.category+'/'+item.slug))throw new Error('Invalid or reserved asset '+(item.slug??'')+'.')
    const list=value=>Array.isArray(value)?value.filter(entry=>typeof entry==='string').slice(0,32).map(entry=>entry.slice(0,100)):[]
    return {id:item.category+'/'+item.slug,category:item.category,name:item.name.slice(0,100),folder:item.folder.slice(0,100),
      teluguish:String(item.teluguish??'').slice(0,100),aliases:list(item.aliases),tags:list(item.tags),emotions:list(item.emotions),
      format:item.format.slice(0,12),cloudinaryId:item.cloudinaryId}
  })
  saveAssets(catalogDb(),assets)
  return assets.length
}
