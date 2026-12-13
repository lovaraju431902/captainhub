'use client'

import {useDeferredValue,useState} from 'react'
import {keepPreviousData,QueryClient,QueryClientProvider,useQuery,useQueryClient} from '@tanstack/react-query'
import {ArrowDownToLine,AudioLines,ChevronLeft,ChevronRight,Folder,Image,Layers3,Search} from 'lucide-react'
import {AssetManager} from './asset-manager'
import {Badge,Button,Card,CardContent,Input} from './ui'

const pageSize=30
async function getJSON(url){
  const res=await fetch(url,{cache:'no-cache'})
  if(!res.ok)throw Error('The library is unavailable. Try again shortly.')
  return res.json()
}
function Tile({item}){
  const [playing,setPlaying]=useState(false)
  const kind=item.kind||item.category
  const video=kind==='video'||kind==='green-screen'
  const audio=kind==='music'||kind==='sfx'
  const font=kind==='font'
  return <Card className="asset-card">
    <div className={`asset-preview asset-${kind}`} style={item.colors?{background:`linear-gradient(150deg,${item.colors.join(',')})`}:undefined}>
      {video?(playing?<video src={item.media} controls autoPlay playsInline preload="metadata"/>:<button type="button" onClick={()=>setPlaying(true)} aria-label={'Play '+item.name}>
        {item.preview?<img src={item.preview} alt="" loading="lazy"/>:<Layers3 size={32}/>}<span>Play clip</span>
      </button>):audio?(playing?<audio src={item.media} controls autoPlay preload="metadata"/>:<Button variant="ghost" onClick={()=>setPlaying(true)}><AudioLines aria-hidden="true"/> Play audio</Button>):
        ['png','background'].includes(kind)&&item.media?<img src={item.preview||item.media} alt={item.name} loading="lazy" decoding="async"/>:
        <span aria-hidden="true">{font?'Aa':item.category==='transition'?'A → B':item.name}</span>}
    </div>
    <CardContent>
      <div className="asset-name"><strong>{item.name}</strong><Badge>{item.format}</Badge></div>
      <p>{item.teluguish||item.folder}</p>
      {(item.tags.length>0||item.emotions.length>0)&&<div className="asset-tags">{[...new Set([...item.tags,...item.emotions])].slice(0,5).map(tag=><span key={tag}>#{tag.replaceAll(' ','-')}</span>)}</div>}
      {item.media&&<Button asChild variant="outline" className="download"><a href={item.media} download target="_blank" rel="noreferrer"><ArrowDownToLine aria-hidden="true"/>Open file</a></Button>}
    </CardContent>
  </Card>
}

function Library(){
  const [q,setQ]=useState(''),[category,setCategory]=useState(''),[folder,setFolder]=useState(''),[emotion,setEmotion]=useState(''),[page,setPage]=useState(0)
  const search=useDeferredValue(q)
  const query=useQueryClient()
  const metadata=useQuery({queryKey:['folders'],queryFn:()=>getJSON('/api/assets?folders=1'),staleTime:300000})
  const assets=useQuery({queryKey:['assets',search,category,folder,emotion,page],placeholderData:keepPreviousData,queryFn:()=>getJSON('/api/assets?'+
    new URLSearchParams({q:search,category,folder,emotion,offset:String(page*pageSize),limit:String(pageSize)}))})
  const folders=(metadata.data?.folders??[]).filter(entry=>entry.category===category)
  const activeCategory=metadata.data?.categories.find(([id])=>id===category)?.[1]
  return <div className="library">
    <aside className="library-sidebar">
      <a href="/" className="brand"><Layers3 aria-hidden="true"/><span>CaptainHub <small>Asset Library</small></span></a>
      <nav aria-label="Asset folders">
        <Button className="folder-button" variant={category?'ghost':'default'} onClick={()=>{setCategory('');setFolder('');setPage(0)}}><Image aria-hidden="true"/> All assets</Button>
        {metadata.data?.categories.map(([id,name])=><Button key={id} className="folder-button" variant={id===category?'default':'ghost'}
          onClick={()=>{setCategory(id);setFolder('');setPage(0)}}><Folder aria-hidden="true"/> {name}</Button>)}
      </nav>
    </aside>
    <main>
      <header className="library-header">
        <div><p>Asset Library {activeCategory?' / '+activeCategory:''}</p><h1>{folder||activeCategory||'Browse assets'}</h1></div>
        <label className="asset-search"><Search aria-hidden="true"/><Input type="search" value={q} aria-label="Find an asset" placeholder="Search hen, kodi, calm…"
          onChange={event=>{setQ(event.target.value);setPage(0)}}/></label>
      </header>
      <AssetManager metadata={metadata.data} activeCategory={category} onSaved={()=>Promise.all([query.invalidateQueries({queryKey:['folders']}),query.invalidateQueries({queryKey:['assets']})])}/>
      <div className="library-filters">
        {folders.length>0&&<label>Folder <select value={folder} onChange={event=>{setFolder(event.target.value);setPage(0)}}>
          <option value="">All folders</option>{folders.map(entry=><option value={entry.folder} key={entry.folder}>{entry.folder} ({entry.count})</option>)}
        </select></label>}
        <label>Mood <select value={emotion} onChange={event=>{setEmotion(event.target.value);setPage(0)}}>
          <option value="">All moods</option>{['calm','curious','energetic','playful','positive','thoughtful'].map(e=><option key={e}>{e}</option>)}
        </select></label>
        <p role="status">{assets.isPending?'Loading…':assets.data?.total!==undefined?assets.data.total+' assets':''}</p>
      </div>
      {assets.isError?<p role="alert">{assets.error.message}</p>:assets.data?.items.length===0?<p>No assets match this search.</p>:
        <div className="asset-grid">{assets.data?.items.map(item=><Tile key={item.id} item={item}/>)}</div>}
      {(page>0||assets.data?.next!=null)&&<footer className="library-pages">
        <Button variant="outline" disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft/> Previous</Button>
        <Button variant="outline" disabled={assets.data?.next==null} onClick={()=>setPage(page+1)}>Next <ChevronRight/></Button>
      </footer>}
    </main>
  </div>
}

export function AssetLibrary(){
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{staleTime:60000,retry:1}}}))
  return <QueryClientProvider client={client}><Library/></QueryClientProvider>
}
