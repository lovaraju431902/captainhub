import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUpRight, Captions, CircleAlert, Clapperboard, Film, Layers3, Languages, Play, Sparkles, Upload, Volume2 } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup } from '@/components/ui/field'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { stageReel } from '../shared/reel-handoff.mjs'
import { projectIdFromLocation } from '../shared/project-route.mjs'
import './theme.css'
import './page.css'

const studio = '/studio'
const newReel = `${studio}?action=reel`
const account = `${studio}?action=account`
const navigation = [['Templates', '#templates'], ['How it works', '#workflow'], ['FAQ', '#faq']]
const categories = ['All styles', 'Bold', 'Editorial', 'Behind objects', 'Real Estate']

const looks = [
  { id:'editorial', label:'Editorial', group:'Editorial', image:0, treatment:'editorial', copy:'Make it', accent:'matter.' },
  { id:'punch', label:'Punch', group:'Bold', image:1, treatment:'punch', copy:'SAY IT', accent:'LOUDER' },
  { id:'sticker', label:'Sticker', group:'Bold', image:2, treatment:'sticker', copy:'Wait for', accent:'the payoff' },
  { id:'cover', label:'Cover', group:'Editorial', image:3, treatment:'cover', copy:'The good', accent:'part.' },
  { id:'neon-drift', label:'Neon Drift', group:'Behind objects', image:4, treatment:'neon', copy:'FIND YOUR', accent:'RHYTHM' },
  { id:'estate-number-story', label:'Number Story', group:'Real Estate', image:5, treatment:'number', copy:'Listed at', accent:'$850,000' },
  { id:'magazine', label:'Magazine', group:'Editorial', image:1, treatment:'magazine', copy:'Stay a little', accent:'longer.' },
  { id:'electric-lime', label:'Electric Lime', group:'Bold', image:4, treatment:'electric', copy:'THE NEXT', accent:'BIG THING' },
  { id:'silk-rise', label:'Silk Rise', group:'Behind objects', image:0, treatment:'silk', copy:'A softer', accent:'story.' },
  { id:'estate-estate-stack', label:'Estate Stack', group:'Real Estate', image:5, treatment:'estate', copy:'Your next', accent:'HOME' },
]

const steps = [
  { Icon:Upload, title:'Drop in a clip', text:'Start with a reel, a podcast moment, or footage from your camera roll.' },
  { Icon:Captions, title:'Make it yours', text:'Generate captions, then switch styles, move the text, and pin a sound to the words.' },
  { Icon:Film, title:'Export and post', text:'Download a captioned MP4 or take the timed subtitles with you as an SRT.' },
]

const faqs = [
  ['Can I try it without an account?', 'Yes. Open the sample reel to explore the editor and try styles. Sign in to save projects and upload your own clips.'],
  ['Which video files can I bring?', 'MP4, MOV, M4V, WebM, and MKV are supported, with a 150 MB upload limit and a maximum video length of 15 minutes.'],
  ['Can I caption a video in another language?', 'Yes. Choose a caption language or generate another track. Options include native-script subtitles as well as romanized styles such as Hinglish, Tanglish, and Tenglish. Available generation options depend on the server configuration.'],
  ['What can I download?', 'Download an SRT subtitle file or an MP4 with caption styling, motion, and sound included. The editor supports up to 8K export.'],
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
    <CardHeader className="upload-header"><CardTitle><Clapperboard size={17}/> New reel</CardTitle><CardDescription>Start with your own clip</CardDescription></CardHeader>
    <CardContent className="upload-body">
      <FieldGroup><Field data-invalid={!!error}>
        <div className="drop-zone" data-dragging={dragging} aria-busy={busy}
          onDragOver={event => { event.preventDefault(); if (!busy) { event.dataTransfer.dropEffect = 'copy'; setDragging(true) } }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }}
          onDrop={event => { event.preventDefault(); setDragging(false); void choose(event.dataTransfer.files[0]) }}>
          <div className="upload-icon" aria-hidden="true"><Upload size={25} strokeWidth={1.8}/></div>
          <strong>Drop your video here</strong>
          <FieldDescription>MP4, MOV, WebM, MKV · Up to 150 MB</FieldDescription>
          <input ref={input} className="sr-only" type="file" tabIndex={-1} aria-label="Choose a video file" aria-invalid={!!error}
            accept=".mp4,.mov,.m4v,.webm,.mkv" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void choose(file) }}/>
          <Button disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Opening editor…' : 'Choose video'}<ArrowRight data-icon="inline-end"/></Button>
        </div>
      </Field></FieldGroup>
      {error && <Alert variant="destructive" role="alert" className="mt-3"><CircleAlert/><AlertDescription>{error}{handoffBlocked && <a className="underline" href={newReel}>Choose it in the editor</a>}</AlertDescription></Alert>}
    </CardContent>
    <CardFooter className="upload-footer"><span>Just looking around?</span><Button variant="ghost" size="sm" asChild><a href={studio}><Play data-icon="inline-start"/>Try a sample</a></Button></CardFooter>
  </Card>
}

function TemplateGallery() {
  const [category, setCategory] = useState(categories[0])
  const reduced = useReducedMotion()
  const filtered = category === categories[0] ? looks : looks.filter(look => look.group === category)
  return <section id="templates" className="shell gallery section-pad" aria-labelledby="gallery-title">
    <div className="section-heading">
      <div><p className="eyebrow"><Layers3 size={15}/> Template library</p><h2 id="gallery-title">Find your <em>look.</em></h2></div>
      <p>115 ways to make a caption feel like yours.</p>
    </div>
    <Tabs value={category} onValueChange={setCategory}>
      <TabsList className="gallery-tabs" aria-label="Filter caption templates">
        {categories.map(name => <TabsTrigger key={name} value={name}>{name}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={category}>
        <motion.div layout={!reduced} className="template-wall" aria-live="polite">
      <AnimatePresence initial={false} mode="popLayout">
        {filtered.map((look, index) => <motion.article layout={!reduced} key={look.id} className="look-card"
          initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} transition={{ duration:.28, delay:Math.min(index, 5)*.025 }}>
          <a href={`${studio}?template=${encodeURIComponent(look.id)}`} aria-label={`Try the ${look.label} template`}>
            <div className={`look-visual ${look.treatment}`}>
              <div className={`look-photo photo-${look.image}`} aria-hidden="true"/>
              <div className="look-copy" aria-hidden="true"><span>{look.copy}</span><strong>{look.accent}</strong></div>
            </div>
            <div className="look-meta"><div><h3>{look.label}</h3><span>{look.group}</span></div><span className="look-arrow"><ArrowUpRight size={16}/></span></div>
          </a>
        </motion.article>)}
      </AnimatePresence>
        </motion.div>
      </TabsContent>
    </Tabs>
    <div className="gallery-more"><Button variant="outline" asChild><a href={`${studio}?action=templates`}>Explore all templates in the editor <ArrowRight data-icon="inline-end"/></a></Button></div>
  </section>
}

function Landing() {
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    fetch('/api/auth/get-session', { signal: request.signal }).then(response => response.json())
      .then(session => setSignedIn(Boolean(session?.user))).catch(() => {})
    return () => request.abort()
  }, [])
  return <MotionConfig reducedMotion="user" transition={{ duration:.55, ease:[.22,1,.36,1] }}>
    <header className="shell landing-nav">
      <Wordmark/>
      <nav aria-label="Main navigation">{navigation.map(([label,href]) => <a key={label} href={href}>{label}</a>)}</nav>
      <Button variant="outline" size="sm" asChild><a href={account}>{signedIn ? 'My projects' : 'Sign in'} <ArrowUpRight data-icon="inline-end"/></a></Button>
    </header>
    <main>
      <section className="hero-panel shell" aria-labelledby="hero-title">
        <div className="hero-grid">
          <motion.div className="hero-copy" initial={{ opacity:0,y:14 }} animate={{ opacity:1,y:0 }}>
            <Badge variant="secondary"><Sparkles data-icon="inline-start"/> AI captions for short video</Badge>
            <h1 id="hero-title">Make every<br/>word <em>land.</em></h1>
            <p>Give your clips captions with character. Generate, style, and sync your words in one editor.</p>
            <a className="hero-link" href="#templates">See the styles <ArrowDown size={15}/></a>
          </motion.div>
          <motion.div className="uploader-stack" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ delay:.09 }}>
            <UploadCard/>
          </motion.div>
        </div>
      </section>
      <TemplateGallery/>
      <motion.section id="workflow" className="shell section-pad workflow" initial={{ opacity:0,y:18 }} whileInView={{opacity:1,y:0}} viewport={{ once:true, amount:.18 }}>
        <div className="section-heading"><div><p className="eyebrow"><Clapperboard size={15}/> How it works</p><h2>Clip to <em>captioned.</em></h2></div></div>
        <div className="steps">{steps.map(({Icon,title,text}) => <Card key={title} className="gap-0"><CardHeader><div className="step-icon"><Icon size={20}/></div><CardTitle>{title}</CardTitle><CardDescription>{text}</CardDescription></CardHeader></Card>)}</div>
      </motion.section>
      <section className="shell feature-strip" aria-label="Editor features">
        <div><Languages size={20}/><strong>Translate and romanize</strong><span>Try Tenglish, Hinglish, or a native-script track.</span></div>
        <div><Volume2 size={20}/><strong>Sound that follows the words</strong><span>20 sounds with caption, word, and highlight timing.</span></div>
        <div><Layers3 size={20}/><strong>Text behind the subject</strong><span>Bring depth to selected styles.</span></div>
      </section>
      <motion.section id="faq" className="shell section-pad faq" initial={{ opacity:0,y:18 }} whileInView={{opacity:1,y:0}} viewport={{ once:true, amount:.15 }}>
        <div><p className="eyebrow">FAQ</p><h2>A few <em>answers.</em></h2></div>
        <Accordion type="single" collapsible>{faqs.map(([question, answer]) => <AccordionItem key={question} value={question}><AccordionTrigger>{question}</AccordionTrigger><AccordionContent>{answer}</AccordionContent></AccordionItem>)}</Accordion>
      </motion.section>
      <section className="shell final-cta"><div><h2>Ready to roll?</h2><p>Turn your next clip into a captioned reel.</p></div><Button variant="secondary" asChild><a href={newReel}>Start a reel <ArrowUpRight data-icon="inline-end"/></a></Button></section>
    </main>
    <footer className="shell landing-footer"><Wordmark/><nav aria-label="Footer navigation">{navigation.map(([label,href]) => <a key={label} href={href}>{label}</a>)}<a href={studio}>Editor</a></nav><small>© {new Date().getFullYear()} CaptainHub</small></footer>
  </MotionConfig>
}

if (projectIdFromLocation(location)) location.replace(studio + location.search + location.hash)
else createRoot(document.getElementById('root')!).render(<Landing/>)
