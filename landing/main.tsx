import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUpRight, Captions, CircleAlert, Clapperboard, FileText, Film, Layers3, Languages, Menu, Sparkles, Upload, Volume2, X } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup } from '@/components/ui/field'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TemplateGallery } from './template-gallery'
import { stageReel } from '../shared/reel-handoff.mjs'
import { projectIdFromLocation } from '../shared/project-route.mjs'
import { pricingCards, pricingFeatures } from '../shared/billing.mjs'
import '../web/pricing.css'
import './theme.css'
import './page.css'
import '../web/demo-footage.css'
import { demoPoster, mountDemoFootage } from '../web/demo-footage.mjs'
import { observePreview } from '../web/visible-previews.mjs'

const studio = '/studio'
const newReel = `${studio}?action=reel`
const account = `${studio}?action=account`
const navigation = [['Templates', '#templates'], ['Features', '#features'], ['How it works', '#workflow'], ['Pricing','#pricing'], ['FAQ', '#faq']]
const reveal = { initial:{opacity:0,y:22}, whileInView:{opacity:1,y:0}, viewport:{once:true,amount:.12} } as const
const heroLooks = [
  {id:'editorial', name:'Editorial', photo:0, lead:'Make it', impact:'matter.'},
  {id:'punch', name:'Punch', photo:1, lead:'Say it', impact:'louder.'},
  {id:'sticker', name:'Sticker', photo:2, lead:'Wait for', impact:'the payoff.'},
]
const steps = [
  { Icon:Upload, title:'Drop in a clip', text:'Start with a reel, a podcast moment, or footage from your camera roll.' },
  { Icon:Captions, title:'Make it yours', text:'Generate captions, then switch styles, move the text, and pin a sound to the words.' },
  { Icon:Film, title:'Export and post', text:'Download a captioned MP4 or take the timed subtitles with you as an SRT.' },
]

const faqs = [
  ['Can I try it without an account?', 'Yes. Preview every template on this page. Sign in to edit and save your own clips.'],
  ['Which video files can I bring?', 'MP4, MOV, M4V, WebM, and MKV are supported, with a 150 MB upload limit and a maximum video length of 15 minutes.'],
  ['Can I caption a video in another language?', 'Yes. Choose a caption language or generate another track. Options include native-script subtitles as well as romanized styles such as Hinglish, Tanglish, and Tenglish. Available generation options depend on the server configuration.'],
  ['What can I download?', 'Download an SRT subtitle file or an MP4 with styled, animated captions in 2K, 1080p, or 720p.'],
]

const languageExamples = [
  { id:'te', label:'Telugu', lang:'te', first:'సిద్ధమేనా?', second:'మొదలుపెడదాం!' },
  { id:'tenglish', label:'Tenglish', lang:'te-Latn', first:'Ready aa?', second:'Start cheddam!' },
  { id:'tanglish', label:'Tanglish', lang:'ta-Latn', first:'Ready ah?', second:'Start pannalaam!' },
  { id:'hinglish', label:'Hinglish', lang:'hi-Latn', first:'Ready ho?', second:'Chalo shuru karte hain!' },
]

function Wordmark() {
  return <a href="/" className="wordmark" aria-label="CaptainHub home"><span className="brand-mark"><Captions size={21} strokeWidth={2.2}/></span>captain<span>hub.</span></a>
}

function UploadCard() {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [handoffBlocked, setHandoffBlocked] = useState(false)

  async function choose(file?: File) {
    if (!file || busy) return
    setError('')
    setHandoffBlocked(false)
    if (!/\.(mp4|mov|m4v|webm|mkv)$/i.test(file.name)) { setError('Choose an MP4, MOV, M4V, WebM, or MKV video.'); return }
    if (!file.size || file.size > 150 * 1024 * 1024) { setError('Choose a video file up to 150 MB.'); return }
    setBusy(true)
    try { location.assign(`${studio}?reel=${encodeURIComponent(await stageReel(file))}`) }
    catch { setError('This browser could not hand off the video.'); setHandoffBlocked(true); setBusy(false) }
  }

  return <Card className="upload-card gap-0 p-0">
    <CardContent className="upload-body">
      <FieldGroup><Field data-invalid={!!error}>
        <div className="drop-zone" data-dragging={dragging} aria-busy={busy}
          onDragOver={event => { event.preventDefault(); if (!busy) { event.dataTransfer.dropEffect = 'copy'; setDragging(true) } }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }}
          onDrop={event => { event.preventDefault(); setDragging(false); void choose(event.dataTransfer.files[0]) }}>
          <span className="upload-icon" aria-hidden="true"><Upload size={21}/></span>
          <div className="upload-details"><strong>Drop your video here</strong><FieldDescription>MP4, MOV, M4V, WebM, MKV · Up to 150 MB</FieldDescription></div>
          <input ref={input} className="sr-only" type="file" tabIndex={-1} aria-label="Choose a video file" aria-invalid={!!error}
            accept=".mp4,.mov,.m4v,.webm,.mkv" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void choose(file) }}/>
          <Button disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Opening editor…' : 'Choose a video'}<ArrowUpRight data-icon="inline-end"/></Button>
        </div>
      </Field></FieldGroup>
      {error && <Alert variant="destructive" role="alert" className="mt-3"><CircleAlert/><AlertDescription>{error}{handoffBlocked && <a className="underline" href={newReel}>Choose it in the editor</a>}</AlertDescription></Alert>}
      <div className="upload-links">
        <a href="#templates">Browse caption styles <ArrowDown size={14}/></a>
        <span>10 credits with a new account</span>
      </div>
    </CardContent>
  </Card>
}

function HeroShowcase() {
  const [selected, setSelected] = useState(heroLooks[0].id)
  const stage=useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  useEffect(()=>{
    const host=stage.current?.querySelector<HTMLElement>('.showcase-stage:not([hidden]) .demo-footage')
    if(!host || reducedMotion)return
    let stop: (()=>void)|undefined
    const unobserve=observePreview(host,visible=>{
      if(visible)stop ??= mountDemoFootage(host,Number(host.dataset.demoId))
      else {stop?.();stop=undefined}
    })
    return ()=>{unobserve();stop?.()}
  },[selected,reducedMotion])
  return <motion.div className="hero-showcase" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.12}}>
    <div ref={stage}>
    <Tabs className="showcase-tabs" value={selected} onValueChange={setSelected}>
      <div className="showcase-header"><span><Captions size={15}/> Style preview</span><span>9:16</span></div>
      {heroLooks.map((look, index) => <TabsContent key={look.id} value={look.id} className="showcase-stage">
        <div className="showcase-side look-photo" style={{backgroundImage:`url(${demoPoster(heroLooks[(index+1)%heroLooks.length].photo)})`}} aria-hidden="true"/>
        <div className="showcase-side look-photo" style={{backgroundImage:`url(${demoPoster(heroLooks[(index+2)%heroLooks.length].photo)})`}} aria-hidden="true"/>
        <motion.div className="showcase-reel" data-look={look.id} initial={reducedMotion ? false : {opacity:0,scale:.98}} animate={{opacity:1,scale:1}}>
          <div className="demo-footage" data-demo-id={look.photo} aria-hidden="true"><img alt="" src={demoPoster(look.photo)}/><canvas data-demo-base/></div>
          <motion.p initial={reducedMotion ? false : {opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{delay:.1}}>
            {look.lead}<strong>{look.impact}</strong>
          </motion.p>
        </motion.div>
      </TabsContent>)}
      <div className="showcase-controls">
        <TabsList aria-label="Try a caption style">{heroLooks.map(look => <TabsTrigger value={look.id} key={look.id}>{look.name}</TabsTrigger>)}</TabsList>
        <a href={studio + '?template=' + selected} aria-label="Use this caption style" title="Use this style"><ArrowUpRight size={17}/></a>
      </div>
    </Tabs>
    </div>
  </motion.div>
}

function EditorFeatures() {
  return <motion.section id="features" className="shell section-pad" aria-labelledby="features-title" {...reveal}>
    <div className="feature-board">
      <div className="section-heading"><div><p className="eyebrow">The caption editor</p><h2 id="features-title">Make the edit<br/> <em>feel like yours.</em></h2></div>
        <p>Change the look, timing, and placement of any line right in the video preview.</p>
      </div>
      <div className="feature-strip" aria-label="Editor features">
        <div><Sparkles size={20}/><strong>Transitions for each caption</strong><span>Preview entrances and exits before applying them.</span></div>
        <div><Volume2 size={20}/><strong>Sound that follows the words</strong><span>Sync sound effects to captions, words, or highlights.</span></div>
        <div><Layers3 size={20}/><strong>Text behind the subject</strong><span>Layer key words behind the person on screen.</span></div>
      </div>
    </div>
  </motion.section>
}

function CaptionFeatures() {
  return <>
    <motion.section id="languages" className="shell section-pad language-feature" aria-labelledby="languages-title" initial={{opacity:0,y:16}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}}>
      <div className="language-copy">
        <p className="eyebrow"><Languages size={15}/> Caption languages</p>
        <h2 id="languages-title">Make it sound <em>like you.</em></h2>
        <p>Keep the language you speak, switch to its native script, or translate captions for a different audience.</p>
      </div>
      <Tabs defaultValue="tenglish" className="language-demo">
        <TabsList aria-label="Try caption languages">
          {languageExamples.map(example => <TabsTrigger value={example.id} key={example.id}>{example.label}</TabsTrigger>)}
        </TabsList>
        {languageExamples.map(example => <TabsContent key={example.id} value={example.id} className="language-caption">
          <motion.p lang={example.lang} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.26}}>
            {example.first} <strong>{example.second}</strong>
          </motion.p>
        </TabsContent>)}
      </Tabs>
    </motion.section>
    <motion.section id="exports" className="shell section-pad export-feature" aria-labelledby="exports-title" {...reveal}>
      <div className="section-heading"><div><p className="eyebrow"><Film size={15}/> Download options</p><h2 id="exports-title">Ready to <em>post.</em></h2></div></div>
      <div className="export-cards">
        <Card className="export-card export-video gap-0"><CardHeader><div className="step-icon"><Film size={20}/></div>
          <CardTitle>Captioned video</CardTitle><CardDescription>Download an MP4 with the caption styles and animations built into the video.</CardDescription>
        </CardHeader><CardContent className="format-list">{['720p','1080p','2K'].map(size => <Badge variant="secondary" key={size}>{size}</Badge>)}</CardContent></Card>
        <Card className="export-card export-subtitles gap-0"><CardHeader><div className="step-icon"><FileText size={20}/></div>
          <CardTitle>Timed subtitles</CardTitle><CardDescription>Take an SRT file into another editor or upload it as a subtitle track.</CardDescription>
        </CardHeader><CardContent className="format-list"><Badge variant="secondary">SRT</Badge></CardContent></Card>
      </div>
    </motion.section>
  </>
}

function Landing() {
  const [signedIn, setSignedIn] = useState(false)
  const [menuOpen,setMenuOpen] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    fetch('/api/auth/get-session', { signal: request.signal }).then(response => response.json())
      .then(session => setSignedIn(Boolean(session?.user))).catch(() => {})
    return () => request.abort()
  }, [])
  return <MotionConfig reducedMotion="user" transition={{ duration:.55, ease:[.22,1,.36,1] }}>
    <header className="shell landing-nav" onKeyDown={event => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); document.getElementById('landing-menu-toggle')?.focus() } }}>
      <Wordmark/>
      <nav id="landing-links" aria-label="Main navigation" data-open={menuOpen}>{navigation.map(([label,href]) => <a key={label} href={href} onClick={()=>setMenuOpen(false)}>{label}</a>)}</nav>
      <div className="landing-actions">
        <Button variant="outline" asChild><a href={signedIn ? '/projects' : account}>{signedIn ? 'My projects' : 'Sign in'} <ArrowUpRight data-icon="inline-end"/></a></Button>
        <Button id="landing-menu-toggle" variant="outline" size="icon" type="button" aria-controls="landing-links" aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</Button>
      </div>
    </header>
    <main>
      <section className="hero-panel" aria-labelledby="hero-title">
        <div className="hero-inner shell">
          <motion.div className="hero-copy" initial={{ opacity:0,y:16 }} animate={{ opacity:1,y:0 }}>
            <p className="eyebrow">The caption studio for short-form video</p>
            <h1 id="hero-title">Make every<br className="hero-break"/> word <em>land.</em></h1>
            <p className="hero-description">Go from raw footage to a captioned reel. Pick a style, edit every word, and export when it feels right.</p>
            <UploadCard/>
          </motion.div>
          <HeroShowcase/>
        </div>
      </section>
      <TemplateGallery/>
      <EditorFeatures/>
      <CaptionFeatures/>
      <motion.section id="workflow" className="shell section-pad workflow" initial={{ opacity:0,y:18 }} whileInView={{opacity:1,y:0}} viewport={{ once:true, amount:.18 }}>
        <div className="section-heading"><div><p className="eyebrow"><Clapperboard size={15}/> How it works</p><h2>Clip to <em>captioned.</em></h2></div></div>
        <div className="steps">{steps.map(({Icon,title,text}) => <Card key={title} className="gap-0"><CardHeader><div className="step-icon"><Icon size={20}/></div><CardTitle>{title}</CardTitle><CardDescription>{text}</CardDescription></CardHeader></Card>)}</div>
      </motion.section>
      <motion.section id="pricing" className="shell pricing-section" aria-labelledby="pricing-title" {...reveal}><h2 id="pricing-title">Pricing</h2><p>Start with 10 free credits, then top up whenever you need more.</p><div className="pricing-grid">{pricingCards.map(pack=><article className="price-card" data-plan={pack.id} key={pack.id}>
        <span className="price-icon" aria-hidden="true">{pack.name[0]}</span>{pack.id==='creator' && <span className="price-badge">Best for creators</span>}
        <h3>{pack.name}</h3><p>{pack.description}</p><strong>₹{pack.amount/100}</strong><small>{pack.credits} credits · {pack.amount?'one-time pack':'new account'}</small>
        <ul className="price-features">{pricingFeatures(pack).map(feature=><li key={feature}>{feature}</li>)}</ul>
        <a className="price-action" href={pack.amount?'/billing?pack='+pack.id:account}>{pack.amount?'Buy credits':'Start free'}</a>
      </article>)}</div></motion.section>
      <motion.section id="faq" className="shell section-pad faq" {...reveal}>
        <div><p className="eyebrow">FAQ</p><h2>A few <em>answers.</em></h2></div>
        <Accordion type="single" collapsible>{faqs.map(([question, answer]) => <AccordionItem key={question} value={question}><AccordionTrigger>{question}</AccordionTrigger><AccordionContent>{answer}</AccordionContent></AccordionItem>)}</Accordion>
      </motion.section>
      <motion.section className="shell final-cta" {...reveal}><div><h2>Ready to roll?</h2><p>Start with a clip from your camera roll.</p></div><Button variant="secondary" asChild><a href={newReel}>Start a reel <ArrowUpRight data-icon="inline-end"/></a></Button></motion.section>
    </main>
    <footer className="shell landing-footer"><Wordmark/><nav aria-label="Footer navigation">{navigation.map(([label,href]) => <a key={label} href={href}>{label}</a>)}<a href={studio}>Editor</a></nav><small>© {new Date().getFullYear()} CaptainHub</small></footer>
  </MotionConfig>
}

if (projectIdFromLocation(location)) location.replace(studio + location.search + location.hash)
else createRoot(document.getElementById('root')!).render(<Landing/>)
