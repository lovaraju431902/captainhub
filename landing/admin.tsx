import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AnimatePresence,MotionConfig,motion} from 'framer-motion'
import {ChartColumn,Users,ListOrdered,PanelLeftClose,PanelLeftOpen,RefreshCw} from 'lucide-react'
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from './components/ui/card'
import {Button} from './components/ui/button'
import {Badge} from './components/ui/badge'
import {Alert,AlertDescription} from './components/ui/alert'
import {Field,FieldGroup,FieldLabel} from './components/ui/field'
import {googleSignIn} from '../web/google-sign-in.mjs'
import './theme.css'
import './admin.css'

const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2})
const money=amount=>currency.format(amount/100)
const date=value=>new Date(value).toLocaleDateString()
const tabs=[['overview','Overview',ChartColumn],['users','Users',Users],['queue','Export queue',ListOrdered]] as const
async function api(route,method='GET',body?,signal?){
  const res=await fetch('/api/admin/'+route,{method,signal,headers:body?{'Content-Type':'application/json'}:{},body:body&&JSON.stringify(body)})
  if(res.status===204)return
  const data=await res.json()
  if(!res.ok)throw Object.assign(new Error(data.error||'Request failed.'),{status:res.status})
  return data
}
function App(){
  const [tab,setTab]=useState('overview'),[collapsed,collapse]=useState(false)
  const [overview,setOverview]=useState<any>(),[data,setData]=useState<any>()
  const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(0)
  const [error,setError]=useState<any>(),[pending,setPending]=useState(false),[edit,setEdit]=useState<any>(),[refresh,reload]=useState(0),[saving,setSaving]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    const ctl=new AbortController()
    api('overview','GET',undefined,ctl.signal).then(setOverview).catch(err=>{if(err.name!=='AbortError')setError(err)})
    return ()=>ctl.abort()
  },[refresh])
  useEffect(()=>{
    setData(undefined);setEdit(undefined)
    if(tab==='overview'||!overview)return
    const ctl=new AbortController()
    const route=tab==='users'?'users?'+new URLSearchParams({search:query,page:String(page)}):'queue'
    setPending(true)
    function load(){
      api(route,'GET',undefined,ctl.signal).then(value=>{setData(value);setPending(false)}).catch(err=>{if(err.name!=='AbortError'){setError(err);setPending(false)}})
    }
    load()
    const timer=tab==='queue'?setInterval(load,8000):undefined
    return ()=>{ctl.abort();clearInterval(timer)}
  },[tab,query,page,overview?.admin,refresh])
  async function mutate(route,method,body?){
    setSaving(true);setError(undefined);setNotice('')
    try{
      const result=await api(route,method,body)
      setNotice(result?.pendingCleanup?'Account deleted. Some media objects still need cleanup.':'Changes saved.')
      setEdit(undefined);reload(value=>value+1)
    }catch(err){setError(err)}finally{setSaving(false)}
  }
  const denied=error?.status===401||error?.status===403
  const bars=overview?.days??[], max=Math.max(1,...bars.map(day=>day.amount)), current=tabs.find(item=>item[0]===tab)
  return <MotionConfig reducedMotion="user"><div className={'admin-layout'+(collapsed?' rail-compact':'')}>
    <aside className="admin-rail"><a href="/" className="admin-brand">{collapsed?'CH':'CaptainHub'}</a>
      <Button type="button" size="icon" variant="ghost" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} onClick={()=>collapse(value=>!value)}>{collapsed?<PanelLeftOpen/>:<PanelLeftClose/>}</Button>
      {overview&&!denied&&<nav aria-label="Administration">{tabs.map(([id,label,Icon])=><Button key={id} title={label} aria-label={label} aria-current={tab===id?'page':undefined} variant={tab===id?'secondary':'ghost'} onClick={()=>{if(id!==tab)setData(undefined);setTab(id);setError(undefined);setNotice('')}}><Icon data-icon="inline-start"/>{!collapsed&&label}</Button>)}</nav>}
    </aside>
    <main className="admin-main">
      <header className="admin-header"><div><small>Administration</small><h1>{current?.[1]}</h1></div><nav><a href="/dashboard">Dashboard</a><a href="/studio">Editor</a>
        {overview&&!denied&&<Button variant="outline" size="icon" aria-label="Refresh data" onClick={()=>{setError(undefined);reload(value=>value+1)}}><RefreshCw/></Button>}</nav></header>
      {error&&<Alert variant="destructive"><AlertDescription>{error.message}</AlertDescription></Alert>}
      {notice&&<p role="status">{notice}</p>}
      {denied&&<Button onClick={()=>googleSignIn('/admin').catch(setError)}>Sign in with Google</Button>}
      {!overview&&!error&&<p role="status">Loading administration…</p>}
      {overview&&!denied&&<AnimatePresence mode="wait"><motion.section key={tab} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.18}}>
       {tab==='overview'&&<>
        <div className="admin-metrics">{[['Captured revenue',money(overview.gross)],['Paying users',overview.customers],['Top-ups',overview.topups],['Accounts',overview.users],['Projects',overview.projects],['Queued / running',overview.queued+' / '+overview.running]].map(([label,value])=><Card key={label}><CardHeader><CardDescription>{label}</CardDescription><CardTitle>{value}</CardTitle></CardHeader></Card>)}</div>
        <Card><CardHeader><CardTitle>Captured revenue</CardTitle><CardDescription>Live Razorpay top-ups by UTC day over the last 14 days</CardDescription></CardHeader><CardContent>
          <div className="revenue-chart" aria-label="Daily gross revenue">{bars.map(day=><div key={day.day} title={day.day+' · '+money(day.amount)}><span style={{height:Math.max(2,day.amount/max*100)+'%'}}/><small>{day.day.slice(8)}</small><span className="sr-only">{day.day} {money(day.amount)}</span></div>)}</div>
        </CardContent></Card>
       </>}
       {tab==='users'&&<Card><CardHeader><CardTitle>User accounts</CardTitle><CardDescription>View balances, projects and completed live top-ups.</CardDescription></CardHeader><CardContent>
        <form className="admin-search" onSubmit={event=>{event.preventDefault();setPage(0);setQuery(search.trim())}}><label>Search users <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or email"/></label><Button type="submit" variant="outline">Search</Button></form>
        {edit&&<form className="admin-edit" onSubmit={event=>{event.preventDefault();void mutate('users/'+encodeURIComponent(edit.id),'PATCH',{name:edit.name,creditAdjustment:Number(edit.adjustment)})}}>
          <FieldGroup><Field><FieldLabel htmlFor="edit-name">Name</FieldLabel><input id="edit-name" value={edit.name} required maxLength={100} onChange={e=>setEdit({...edit,name:e.target.value})}/></Field>
          <Field><FieldLabel htmlFor="edit-credits">Credit adjustment</FieldLabel><input id="edit-credits" type="number" step="1" value={edit.adjustment} onChange={e=>setEdit({...edit,adjustment:e.target.value})}/></Field></FieldGroup>
          <div><Button type="submit" disabled={saving}>Save user</Button> <Button type="button" variant="outline" onClick={()=>setEdit(undefined)}>Cancel</Button></div>
        </form>}
        {pending&&<p role="status">Loading users…</p>}
        {data&&<div className="admin-table"><table><thead><tr><th>User</th><th>Credits</th><th>Projects</th><th>Top-ups</th><th>Latest pack</th><th>Actions</th></tr></thead>
        <tbody>{data.rows.map(user=><tr key={user.id}><td><strong>{user.name}</strong><small>{user.email} · Joined {date(user.createdAt)}</small></td><td>{user.unlimitedCredits?'Unlimited':user.creditBalance}</td><td>{user._count.projects}</td><td>{user._count.creditOrders}</td><td>{user.unlimitedCredits?'Administrator':(user.creditOrders[0]?.pack||'Free')}{!user.unlimitedCredits&&user.creditOrders[0]?.mode==='test'?' (test)':!user.unlimitedCredits&&user.creditOrders[0]?.mode==='unknown'?' (legacy)':''}</td>
          <td><Button size="sm" variant="outline" onClick={()=>setEdit({...user,adjustment:'0'})}>Edit</Button> <Button size="sm" variant="destructive" disabled={saving} onClick={()=>{if(confirm('Permanently delete '+user.email+' and their projects?'))void mutate('users/'+encodeURIComponent(user.id),'DELETE')}}>Delete</Button></td></tr>)}</tbody></table>
        {!data.rows.length&&<p>No users match this search.</p>}</div>}
        <div className="admin-pages"><Button size="sm" variant="outline" disabled={!page||pending} onClick={()=>setPage(page-1)}>Previous</Button><span>Page {page+1}</span><Button size="sm" variant="outline" disabled={!data?.more||pending} onClick={()=>setPage(page+1)}>Next</Button></div>
       </CardContent></Card>}
       {tab==='queue'&&<Card><CardHeader><CardTitle>Active exports</CardTitle><CardDescription>Queued and running projects. Refreshes every 8 seconds.</CardDescription></CardHeader><CardContent>
        {pending&&<p role="status">Loading exports…</p>}{data?.length===0&&<p>No exports are waiting or running.</p>}
        {data?.length>0&&<div className="admin-table"><table><thead><tr><th>Project</th><th>Status</th><th>Resolution</th><th>Progress</th><th>Action</th></tr></thead><tbody>{data.map(job=><tr key={job.id}><td><strong>{job.project}</strong><small>{job.email} · {date(job.createdAt)}</small></td><td><Badge variant="secondary">{job.state}</Badge></td><td>{job.resolution}</td><td>{job.progress}%</td><td><Button size="sm" variant="outline" disabled={saving} onClick={()=>{if(confirm('Cancel export for '+job.project+' and restore its credits?'))void mutate('queue/'+encodeURIComponent(job.id)+'/cancel','POST',{})}}>Cancel export</Button></td></tr>)}</tbody></table></div>}
       </CardContent></Card>}
      </motion.section></AnimatePresence>}
    </main>
  </div></MotionConfig>
}
createRoot(document.getElementById('admin-root')!).render(<App/>)
