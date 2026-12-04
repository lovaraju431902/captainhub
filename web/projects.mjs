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
  card.append(poster,meta)
  return card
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
}
load().catch(error=>{status.textContent=error.message||'Could not load your projects.'})
