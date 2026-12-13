'use client'
import {useState} from 'react'
import {FolderPlus,Layers3,Upload} from 'lucide-react'
import {Button,Card,CardContent,Input} from './ui'

const types=[['png','Images'],['video','Video clips'],['green-screen','Green screens'],['music','Music'],['sfx','Sound effects'],['font','Fonts'],['background','Background images']]
const tabs=[['upload','Upload asset',Upload],['folder','New folder',FolderPlus],['category','New category',Layers3]]

export function AssetManager({metadata,activeCategory,onSaved}){
  const [mode,setMode]=useState(''),[category,setCategory]=useState(''),[key,setKey]=useState('')
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(null)
  const chosen=category||activeCategory||'png'
  const supported=Object.hasOwn(Object.fromEntries(types),metadata?.kinds?.[chosen]??chosen)
  async function submit(event){
    event.preventDefault()
    const form=event.currentTarget
    setBusy(true)
    setStatus(null)
    try {
      const body=new FormData(form)
      body.set('operation',mode)
      const response=await fetch('/api/manage',{method:'POST',headers:{'x-asset-hub-key':key},body})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'Could not save the change.')
      form.reset()
      setStatus({text:mode==='upload'?'Asset uploaded.':mode==='folder'?'Folder created.':'Category created.'})
      await onSaved()
    } catch(error){setStatus({error:true,text:error.message})}
    finally{setBusy(false)}
  }
  return <section className="asset-manage" aria-label="Manage library">
    <div className="manage-tabs">{tabs.map(([id,label,Icon])=><Button key={id} variant={mode===id?'default':'outline'} aria-pressed={mode===id}
      onClick={()=>{setMode(mode===id?'':id);setCategory('');setStatus(null)}}><Icon aria-hidden="true"/>{label}</Button>)}</div>
    {mode&&<Card><CardContent><form key={mode} onSubmit={submit} className="manage-form">
      <label>{mode==='upload'?'Asset name':mode==='folder'?'Folder name':'Category name'}<Input name="name" maxLength="100" required/></label>
      {mode==='category'?<label>Media type<select name="kind">{types.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>:
        <label>Category<select name="category" value={chosen} onChange={event=>setCategory(event.target.value)}>{metadata?.categories.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
      {mode==='upload'&&<>
        <label>Folder<Input name="folder" list="manage-folders" placeholder="Uploads" maxLength="100"/></label>
        <datalist id="manage-folders">{metadata?.folders.filter(item=>item.category===chosen).map(item=><option key={item.folder} value={item.folder}/>)}</datalist>
        <label>Telugu or Tenglish name<Input name="teluguish" maxLength="100"/></label>
        <label>Search aliases<Input name="aliases" placeholder="hen, kodi, కోడి" maxLength="1000"/></label>
        <label>Hashtags<Input name="tags" placeholder="animal, meme" maxLength="1000"/></label>
        <label>Emotions<Input name="emotions" placeholder="playful, surprised" maxLength="1000"/></label>
        <label>Media file<Input type="file" name="file" required accept="image/png,image/jpeg,image/webp,video/*,audio/*,.ttf,.otf,.woff,.woff2"/></label>
        {!supported&&<p>This category contains built-in editor presets. Choose a media category for file uploads.</p>}
      </>}
      <label>Management key<Input type="password" value={key} onChange={event=>setKey(event.target.value)} required autoComplete="off"/></label>
      <Button type="submit" disabled={busy||(mode==='upload'&&!supported)}>{busy?'Saving…':mode==='upload'?'Upload file':'Create '+mode}</Button>
      {status&&<p role={status.error?'alert':'status'}>{status.text}</p>}
    </form></CardContent></Card>}
  </section>
}
