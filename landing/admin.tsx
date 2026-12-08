import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AnimatePresence,MotionConfig,motion} from 'framer-motion'
import {ArrowDownRight,ArrowUpRight,ChartColumn,ChevronLeft,ChevronRight,CircleDollarSign,Clapperboard,FolderOpen,LayoutDashboard,ListOrdered,PanelLeftClose,PanelLeftOpen,Pencil,ReceiptText,RefreshCw,Search,ShieldCheck,Trash2,Users,Wallet} from 'lucide-react'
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
const tabs=[['overview','Overview',LayoutDashboard],['users','Users',Users],['queue','Export queue',ListOrdered]] as const
const dayLabel=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'})
const compactMoney=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',notation:'compact',maximumFractionDigits:1})
const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()||'CH'
function Revenue({days,gross}) {
  const total=days.reduce((sum,day)=>sum+day.amount,0)
  const previous=days.slice(0,7).reduce((sum,day)=>sum+day.amount,0)
  const current=total-previous
  const peak=Math.max(100,...days.map(day=>day.amount))
  const limit=Math.ceil(peak/100)*100
  const points=days.map((day,index)=>[52+index*47,175-(day.amount/limit)*151])
  const line=points.map(point=>point.join(',')).join(' ')
  return <div className="admin-charts">
    <Card className="admin-chart"><CardHeader><div className="admin-chart-heading"><ChartColumn/><CardTitle>Revenue trend</CardTitle></div>
      <CardDescription>Live payments over the past 14 days · UTC</CardDescription></CardHeader>
      <CardContent><p className="admin-chart-value">{money(total)}</p><p className="admin-caption">{money(gross)} all-time captured revenue</p>
      <svg viewBox="0 0 690 204" role="img" aria-label={'Daily live revenue. Last 14 days total '+money(total)}>
        {[0,1,2,3].map(step=><g key={step}><line className="admin-gridline" x1="52" x2="663" y1={175-step*50.33} y2={175-step*50.33}/>
          <text x="0" y={179-step*50.33}>{compactMoney.format(limit*step/300)}</text></g>)}
        <polygon className="admin-revenue-fill" points={'52,175 '+line+' 663,175'}/>
        <polyline className="admin-revenue-line" points={line}/>
        {days.map((day,index)=><g key={day.day}><circle cx={points[index][0]} cy={points[index][1]} r="3"><title>{day.day} · {money(day.amount)}</title></circle>
          {(index%3===0 || index===13)&&<text x={points[index][0]} y="199" textAnchor="middle">{dayLabel.format(new Date(day.day))}</text>}</g>)}
      </svg></CardContent>
    </Card>
    <Card className="admin-chart"><CardHeader><div className="admin-chart-heading"><ReceiptText/><CardTitle>Top-up activity</CardTitle></div>
      <CardDescription>Live purchases in the past 14 days</CardDescription></CardHeader>
      <CardContent><p className="admin-chart-value">{days.reduce((sum,day)=>sum+day.topups,0)}</p><p className="admin-caption">Completed top-ups</p>
      <div className="admin-period"><span>Last 7 days</span><strong>{money(current)}</strong></div>
      <div className="admin-meter"><span style={{width:current/Math.max(1,current,previous)*100+'%'}}/></div>
      <div className="admin-period"><span>Previous 7 days</span><strong>{money(previous)}</strong></div>
      <div className="admin-meter" data-previous><span style={{width:previous/Math.max(1,current,previous)*100+'%'}}/></div>
      {current!==previous&&<p className="admin-period-change">{current>previous?<ArrowUpRight/>:<ArrowDownRight/>}{money(Math.abs(current-previous))} {current>previous?'higher':'lower'} than previous 7 days</p>}
      </CardContent>
    </Card>
  </div>
}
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
  const current=tabs.find(item=>item[0]===tab)
  return <MotionConfig reducedMotion="user"><div className={'admin-layout'+(collapsed?' rail-compact':'')}>
    <aside className="admin-rail"><a href="/" className="admin-brand" aria-label="CaptainHub home"><span className="admin-brand-icon"><Clapperboard/></span><span className="admin-rail-label">CaptainHub<small>Administration</small></span></a>
      {overview&&!denied&&<nav aria-label="Administration"><p className="admin-rail-label">Workspace</p>{tabs.map(([id,label,Icon])=><Button key={id} title={label} aria-label={label} aria-current={tab===id?'page':undefined} variant={tab===id?'secondary':'ghost'} onClick={()=>{if(id!==tab)setData(undefined);setTab(id);setError(undefined);setNotice('')}}><Icon data-icon="inline-start"/><span className="admin-rail-label">{label}</span></Button>)}
      <p className="admin-rail-label">Shortcuts</p>
      <Button variant="ghost" asChild><a href="/dashboard" title="User dashboard" aria-label="User dashboard"><Wallet data-icon="inline-start"/><span className="admin-rail-label">User dashboard</span></a></Button>
      <Button variant="ghost" asChild><a href="/studio" title="Editor" aria-label="Editor"><Clapperboard data-icon="inline-start"/><span className="admin-rail-label">Editor</span></a></Button>
      </nav>}
      {overview&&!denied&&<div className="admin-identity"><span className="admin-avatar">{initials(overview.admin)}</span><div className="admin-rail-label"><strong>{overview.admin}</strong><small>Administrator</small></div></div>}
    </aside>
    <main className="admin-main">
      <header className="admin-header"><div><Button type="button" size="icon" variant="ghost" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} onClick={()=>collapse(value=>!value)}>{collapsed?<PanelLeftOpen/>:<PanelLeftClose/>}</Button><h1>{current?.[1]}</h1></div><nav aria-label="Page actions">
        {overview&&!denied&&<Button variant="outline" size="icon" aria-label="Refresh data" onClick={()=>{setError(undefined);reload(value=>value+1)}}><RefreshCw/></Button>}</nav></header>
      <div className="admin-body">
      {error&&<Alert variant="destructive"><AlertDescription>{error.message}</AlertDescription></Alert>}
      {notice&&<p role="status">{notice}</p>}
      {denied&&<Button onClick={()=>googleSignIn('/admin').catch(setError)}><img alt="" width="18" height="18" src="/google-signin.svg"/>Sign in with Google</Button>}
      {!overview&&!error&&<p role="status">Loading administration…</p>}
      {overview&&!denied&&<AnimatePresence mode="wait"><motion.section key={tab} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.18}}>
       {tab==='overview'&&<>
        <Card className="admin-metrics">{([
          ['Captured revenue',money(overview.gross),CircleDollarSign,overview.topups+' live top-ups'],
          ['Accounts',overview.users,Users,overview.customers+' paying users'],
          ['Projects',overview.projects,FolderOpen,'Saved in workspaces'],
          ['Export queue',overview.queued+overview.running,ListOrdered,overview.queued+' queued · '+overview.running+' running'],
        ] as const).map(([label,value,Icon,detail])=><div className="admin-metric" key={label}><h2><Icon/>{label}</h2><strong>{value}</strong><p>{detail}</p></div>)}</Card>
        <Revenue days={overview.days} gross={overview.gross}/>
       </>}
       {tab==='users'&&<Card><CardHeader><CardTitle>User accounts</CardTitle><CardDescription>View balances, projects and completed live top-ups.</CardDescription></CardHeader><CardContent>
        <form className="admin-search" onSubmit={event=>{event.preventDefault();setPage(0);setQuery(search.trim())}}><label><span className="sr-only">Search users</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or email"/></label><Button type="submit" variant="outline"><Search data-icon="inline-start"/>Search</Button></form>
        {edit&&<form className="admin-edit" onSubmit={event=>{event.preventDefault();void mutate('users/'+encodeURIComponent(edit.id),'PATCH',{name:edit.name,creditAdjustment:Number(edit.adjustment)})}}>
          <FieldGroup><Field><FieldLabel htmlFor="edit-name">Name</FieldLabel><input id="edit-name" value={edit.name} required maxLength={100} onChange={e=>setEdit({...edit,name:e.target.value})}/></Field>
          <Field><FieldLabel htmlFor="edit-credits">Credit adjustment</FieldLabel><input id="edit-credits" type="number" step="1" value={edit.adjustment} onChange={e=>setEdit({...edit,adjustment:e.target.value})}/></Field></FieldGroup>
          <div><Button type="submit" disabled={saving}>Save user</Button> <Button type="button" variant="outline" onClick={()=>setEdit(undefined)}>Cancel</Button></div>
        </form>}
        {pending&&<p role="status">Loading users…</p>}
        {data&&<div className="admin-table"><table><thead><tr><th>User</th><th>Credits</th><th>Projects</th><th>Top-ups</th><th>Latest pack</th><th>Joined</th><th>Actions</th></tr></thead>
        <tbody>{data.rows.map(user=><tr key={user.id}><td><div className="admin-member"><span className="admin-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><small>{user.email}</small></div></div></td><td>{user.unlimitedCredits?'Unlimited':user.creditBalance}</td><td>{user._count.projects}</td><td>{user._count.creditOrders}</td><td>{user.unlimitedCredits?<Badge variant="secondary"><ShieldCheck/>Admin</Badge>:(user.creditOrders[0]?.pack||'Free')}{!user.unlimitedCredits&&user.creditOrders[0]?.mode==='test'?' (test)':!user.unlimitedCredits&&user.creditOrders[0]?.mode==='unknown'?' (legacy)':''}</td><td>{date(user.createdAt)}</td>
          <td><div className="admin-row-actions"><Button size="sm" variant="ghost" onClick={()=>setEdit({...user,adjustment:'0'})}><Pencil data-icon="inline-start"/>Edit</Button><Button size="sm" variant="ghost" disabled={saving||user.unlimitedCredits} onClick={()=>{if(confirm('Permanently delete '+user.email+' and their projects?'))void mutate('users/'+encodeURIComponent(user.id),'DELETE')}}><Trash2 data-icon="inline-start"/>Delete</Button></div></td></tr>)}</tbody></table>
        {!data.rows.length&&<p>No users match this search.</p>}</div>}
        <div className="admin-pages"><Button size="sm" variant="outline" disabled={!page||pending} onClick={()=>setPage(page-1)}><ChevronLeft data-icon="inline-start"/>Previous</Button><span>Page {page+1}</span><Button size="sm" variant="outline" disabled={!data?.more||pending} onClick={()=>setPage(page+1)}>Next<ChevronRight data-icon="inline-end"/></Button></div>
       </CardContent></Card>}
       {tab==='queue'&&<Card><CardHeader><CardTitle>Active exports</CardTitle><CardDescription>Queued and running projects. Refreshes every 8 seconds.</CardDescription></CardHeader><CardContent>
        {pending&&<p role="status">Loading exports…</p>}{data?.length===0&&<p>No exports are waiting or running.</p>}
        {data?.length>0&&<div className="admin-table"><table><thead><tr><th>Project</th><th>Status</th><th>Resolution</th><th>Progress</th><th>Action</th></tr></thead><tbody>{data.map(job=><tr key={job.id}><td><strong>{job.project}</strong><small>{job.email} · {date(job.createdAt)}</small></td><td><Badge variant="secondary">{job.state}</Badge></td><td>{job.resolution}</td><td>{job.progress}%</td><td><Button size="sm" variant="outline" disabled={saving} onClick={()=>{if(confirm('Cancel export for '+job.project+' and restore its credits?'))void mutate('queue/'+encodeURIComponent(job.id)+'/cancel','POST',{})}}>Cancel export</Button></td></tr>)}</tbody></table></div>}
       </CardContent></Card>}
      </motion.section></AnimatePresence>}
      </div>
    </main>
  </div></MotionConfig>
}
createRoot(document.getElementById('admin-root')!).render(<App/>)
