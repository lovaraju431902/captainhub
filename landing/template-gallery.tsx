import React, { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { catalog, usesForeground } from '../shared/styles.mjs'
import { regionalLanguages, regionalPresets, regionalSample } from '../shared/regional.mjs'
import artBounds from '../web/template-art-bounds.json'
import { observePreview } from '../web/visible-previews.mjs'
import { demoCaptionRows, demoPoster, mountDemoFootage } from '../web/demo-footage.mjs'

const TemplatePreview = lazy(() => import('./template-preview'))
const featured = {
  editorial: { group:'Editorial', photo:0, treatment:'editorial', copy:'Make it', accent:'matter.' },
  punch: { group:'Bold', photo:1, treatment:'punch', copy:'SAY IT', accent:'LOUDER' },
  sticker: { group:'Bold', photo:2, treatment:'sticker', copy:'Wait for', accent:'the payoff' },
  cover: { group:'Editorial', photo:3, treatment:'cover', copy:'The good', accent:'part.' },
  'neon-drift': { group:'Behind objects', photo:4, treatment:'neon', copy:'FIND YOUR', accent:'RHYTHM' },
  'estate-number-story': { group:'Real Estate', photo:5, treatment:'number', copy:'Listed at', accent:'$850,000' },
  magazine: { group:'Editorial', photo:1, treatment:'magazine', copy:'Stay a little', accent:'longer.' },
  'electric-lime': { group:'Bold', photo:4, treatment:'electric', copy:'THE NEXT', accent:'BIG THING' },
  'silk-rise': { group:'Behind objects', photo:0, treatment:'silk', copy:'A softer', accent:'story.' },
  'estate-estate-stack': { group:'Real Estate', photo:5, treatment:'estate', copy:'Your next', accent:'HOME' },
}
const featureById: Partial<Record<string, typeof featured.editorial>> = featured
const bounds: Record<string, number[]> = artBounds
const allStyles = 'All styles'
const byId = new Map(catalog.map(preset => [preset.id, preset]))
const ordered = [...Object.keys(featured).map(id => byId.get(id)!), ...[...catalog].reverse().filter(preset => !Object.hasOwn(featured, preset.id))]
const looks = ordered.map((preset, index) => {
  const feature = featureById[preset.id]
  const group = feature?.group || preset.group || 'Minimal'
  const photo = feature?.photo ?? (group === 'Real Estate' ? 5 : index % 5)
  const regional = group === 'Regional' ? regionalSample(regionalLanguages[0], regionalPresets[preset.id]) : undefined
  const sample = feature ? [feature.copy, feature.accent].join('\n') : regional?.join('\n') || preset.sample || 'Make every word count.'
  return { preset, feature, group, regional, sample, demo:preset.demo ?? photo%3 }
})
const categories = [allStyles, ...new Set(looks.map(look => look.group))]

function Still({look}: {look: typeof looks[number]}) {
  const { feature, regional, preset } = look
  if (feature) return <div className="look-still look-copy"><span>{feature.copy}</span><strong>{feature.accent}</strong></div>
  if (regional) {
    const rows = regionalPresets[preset.id].reference.rows
    return <div lang="te" className="look-still look-copy look-regional">
      {regional.map((line, index) => {
        const row = rows[index]
        return <span key={index} style={{
          color:row.color, fontSize:`${row.scale}em`, fontWeight:row.font.weight,
          backgroundColor:row.plate, textShadow:row.glow ? `0 0 8px ${row.glow}` : undefined,
          ...(row.gradient && { color:'transparent', backgroundImage:`linear-gradient(${row.gradient.join(',')})`, backgroundClip:'text' }),
        }}>{line}</span>
      })}
    </div>
  }
  const artId = preset.id.replace(':', '-')
  if (!bounds[artId]) return <div className="look-still look-copy"><span>{look.sample}</span></div>
  const [width, height, left, top, cropWidth, cropHeight] = bounds[artId]
  const crop = {
    width: `${100 * width / cropWidth}%`, height: `${100 * height / cropHeight}%`,
    left: `${-100 * left / cropWidth}%`, top: `${-100 * top / cropHeight}%`,
  }
  return <div className="look-still look-art" style={{ '--art-ratio': cropWidth / cropHeight } as CSSProperties}>
    <img loading="lazy" decoding="async" alt="" src={`/template-art/${artId}.png`} style={crop}/>
  </div>
}

function TemplateCard({look}: {look: typeof looks[number]}) {
  const card = useRef<HTMLElement>(null)
  const footage = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => observePreview(card.current!, setPlaying), [])
  useEffect(() => {
    if (playing && footage.current) return mountDemoFootage(footage.current,look.demo)
  }, [playing,look.demo])
  const {id, label} = look.preset
  const layered = usesForeground(look.preset.style)
  const rows = demoCaptionRows(look.preset)
  const staticRows = (behind: boolean) => rows.filter(row=>row.behind===behind).map((row,index)=>
    <span className="demo-caption-row" data-gradient={Boolean(row.gradient)} data-serif={row.serif} style={row.style} key={index}>{row.text}</span>)
  return <article ref={card} className="look-card" data-template={id}>
    <a href={`/studio?template=${encodeURIComponent(id)}`} aria-label={`Use the ${label} template`}>
      <div className={`look-visual ${look.feature?.treatment || ''}`} aria-hidden="true">
        <div className="demo-footage" ref={footage} data-demo-id={look.demo}>
          <img alt="" src={demoPoster(look.demo)} loading="lazy" decoding="async"/>
          <canvas data-demo-base/>
          {layered && <>
            <div className="demo-layer demo-behind demo-static">{rows.length ? staticRows(true) :
              <span className="demo-caption-row" style={{top:'33%',fontSize:'24cqw',color:'#fce9b4'}}>{look.sample.split('\n').at(-1)}</span>}</div>
            <img className="demo-subject" alt="" src={demoPoster(look.demo,true)} loading="lazy" decoding="async"/>
            <canvas data-demo-subject/>
          </>}
          <div className="demo-layer demo-front demo-static">{rows.length ? staticRows(false) : layered ?
            <span className="demo-caption-row" style={{top:'68%',fontSize:'9cqw',color:'#fff'}}>{look.sample.split('\n')[0]}</span> : <Still look={look}/>}</div>
          {playing && <Suspense fallback={null}><TemplatePreview preset={look.preset} sample={look.sample}/></Suspense>}
        </div>
      </div>
      <div className="look-meta"><div><h3>{label}</h3><span>{look.group}</span></div><span className="look-arrow"><ArrowUpRight size={16}/></span></div>
    </a>
  </article>
}

export function TemplateGallery() {
  const [category, setCategory] = useState(allStyles)
  const [visible, setVisible] = useState(10)
  const reduced = useReducedMotion()
  const filtered = category === allStyles ? looks : looks.filter(look => look.group === category)
  return <section id="templates" className="shell gallery section-pad" aria-labelledby="gallery-title">
    <motion.div className="section-heading" initial={reduced ? false : {opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}}>
      <div><p className="eyebrow">Template library</p><h2 id="gallery-title">Find your <em>look.</em></h2></div>
      <p>{looks.length} caption styles. Pick any template to start your edit.</p>
    </motion.div>
    <Tabs value={category} onValueChange={next => {setCategory(next);setVisible(10)}}>
      <TabsList className="gallery-tabs" aria-label="Filter caption templates">
        {categories.map(name => <TabsTrigger key={name} value={name}>{name}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={category}>
        <motion.div key={category} className="template-wall" initial={reduced ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:.24}}>
          {filtered.slice(0,visible).map(look => <TemplateCard key={look.preset.id} look={look}/>)}
        </motion.div>
        {visible < filtered.length && <div className="gallery-more">
          <Button variant="outline" onClick={()=>setVisible(count=>count+15)}>Show more templates <ArrowDown data-icon="inline-end"/></Button>
          <span aria-live="polite">{Math.min(visible,filtered.length)} of {filtered.length} styles</span>
        </div>}
      </TabsContent>
    </Tabs>
  </section>
}
