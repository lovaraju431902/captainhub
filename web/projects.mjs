import './projects.css'
import { projectPagePath } from '../shared/project-route.mjs'
import { icons } from './icons.mjs'

const status = document.getElementById('project-status')
const cards = document.getElementById('project-cards')
const visible = new IntersectionObserver(nodes=>{
  for (const {target,isIntersecting} of nodes) {
    if (!isIntersecting) continue
    target.src=target.dataset.src
    visible.unobserve(target)
  }
},{rootMargin:'120px'})
const date = new Intl.DateTimeFormat(undefined,{dateStyle:'medium'})
const expiryDate = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'})
function updateCountdowns() {
  const now=Date.now()
  for (const expiry of cards.querySelectorAll('.project-expiry')) {
    const minutes=Math.ceil((Date.parse(expiry.dateTime)-now)/60_000)
    const expired=minutes<=0
    expiry.textContent=expired?'Expired':`Expires in ${Math.floor(minutes/60)}h ${minutes%60}m`
    if (expired) {
      const card=expiry.closest('a')
      card.removeAttribute('href')
      card.setAttribute('aria-disabled','true')
      const video=card.querySelector('video')
      if (video) {
        visible.unobserve(video)
        video.remove()
      }
    }
  }
}
const time = ms => {
  const total=Math.floor(ms/1000)
  return Math.floor(total/60)+':'+String(total%60).padStart(2,'0')
}
function createCard(project,name) {
  const card=document.createElement('a')
  card.className='project-card'
  card.href=projectPagePath(name,project.id)
  const poster=document.createElement('div')
  poster.className='project-poster'
  poster.innerHTML='<span aria-hidden="true">'+icons.film+'</span>'
  if (project.hasMedia) {
    const video=document.createElement('video')
    video.muted=true
    video.playsInline=true
    video.preload='metadata'
    video.setAttribute('aria-hidden','true')
    video.dataset.src='/api/projects/'+encodeURIComponent(project.id)+'/media'
    poster.append(video)
    visible.observe(video)
    const length=document.createElement('small')
    length.className='project-length'
    length.textContent=time(project.durationMs||0)
    poster.append(length)
  }
  const meta=document.createElement('div')
  meta.className='project-card-meta'
  const title=document.createElement('h2')
  title.textContent=project.title
  const updated=document.createElement('small')
  updated.textContent=date.format(new Date(project.updatedAt))
  meta.append(title,updated)
  if (project.expiresAt) {
    const expiry=document.createElement('time')
    expiry.className='project-expiry'
    expiry.dateTime=project.expiresAt
    const deadline=document.createElement('small')
    deadline.textContent='Deletion time · '+expiryDate.format(new Date(project.expiresAt))
    meta.append(expiry,deadline)
  }
  card.append(poster,meta)
  const wrapper=document.createElement('article')
  const button=document.createElement('button')
  button.type='button'
  button.className='project-delete'
  button.textContent='Delete project'
  button.setAttribute('aria-label','Delete '+project.title)
  button.onclick=async()=>{
    if(!window.confirm('Delete “'+project.title+'” and its uploaded media?'))return
    button.disabled=true
    try {
      const response=await fetch('/api/projects/'+encodeURIComponent(project.id),{method:'DELETE'})
      const result=await response.json()
      if(!response.ok)throw new Error(result.error||'Could not delete this project.')
      const video=card.querySelector('video')
      if(video)visible.unobserve(video)
      wrapper.remove()
      if(!cards.children.length){
        status.textContent='Your saved reels will appear here.'
        status.hidden=false
      }
    } catch(error){
      status.hidden=false
      status.textContent=error.message
      button.disabled=false
    }
  }
  wrapper.append(card,button)
  return wrapper
}
async function load() {
  const [sessionResponse, projectsResponse]=await Promise.all([fetch('/api/auth/get-session'),fetch('/api/projects')])
  const session=await sessionResponse.json()
  if (!session?.user || projectsResponse.status===401) {
    status.textContent='Sign in to see your projects. '
    const link=document.createElement('a')
    link.href='/studio?action=account'
    link.textContent='Sign in'
    status.append(link)
    return
  }
  if (!projectsResponse.ok) throw new Error('Could not load your projects.')
  const projects=await projectsResponse.json()
  status.hidden=Boolean(projects.length)
  status.textContent='Your saved reels will appear here.'
  cards.replaceChildren(...projects.map(project=>createCard(project,session.user.name)))
  updateCountdowns()
}
setInterval(updateCountdowns,30_000)
document.addEventListener('visibilitychange',()=>{if (!document.hidden) updateCountdowns()})
load().catch(error=>{status.textContent=error.message||'Could not load your projects.'})
