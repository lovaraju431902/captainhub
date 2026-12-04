import React, { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Layers3 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { catalog } from '../shared/styles.mjs'
import { regionalLanguages, regionalPresets, regionalSample } from '../shared/regional.mjs'
import artBounds from '../web/template-art-bounds.json'
import { observePreview } from '../web/visible-previews.mjs'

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
  return { preset, feature, group, photo, regional, sample }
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
  const [playing, setPlaying] = useState(false)
  useEffect(() => observePreview(card.current!, setPlaying), [])
  const {id, label} = look.preset
  return <article ref={card} className="look-card" data-template={id}>
    <a href={`/studio?template=${encodeURIComponent(id)}`} aria-label={`Use the ${label} template`}>
      <div className={`look-visual ${look.feature?.treatment || ''}`} aria-hidden="true">
        <div className={`look-photo photo-${look.photo}`}/>
        <Still look={look}/>
        {playing && <Suspense fallback={null}><TemplatePreview preset={look.preset} photo={look.photo} sample={look.sample}/></Suspense>}
      </div>
      <div className="look-meta"><div><h3>{label}</h3><span>{look.group}</span></div><span className="look-arrow"><ArrowUpRight size={16}/></span></div>
    </a>
  </article>
}

export function TemplateGallery() {
  const [category, setCategory] = useState(allStyles)
  const reduced = useReducedMotion()
  const filtered = category === allStyles ? looks : looks.filter(look => look.group === category)
  return <section id="templates" className="shell gallery section-pad" aria-labelledby="gallery-title">
    <div className="section-heading">
      <div><p className="eyebrow"><Layers3 size={15}/> Template library</p><h2 id="gallery-title">Find your <em>look.</em></h2></div>
      <p>{looks.length} caption styles with animated previews.</p>
    </div>
    <Tabs value={category} onValueChange={setCategory}>
      <TabsList className="gallery-tabs" aria-label="Filter caption templates">
        {categories.map(name => <TabsTrigger key={name} value={name}>{name}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={category}>
        <motion.div key={category} className="template-wall" initial={reduced ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:.24}}>
          {filtered.map(look => <TemplateCard key={look.preset.id} look={look}/>)}
        </motion.div>
      </TabsContent>
    </Tabs>
  </section>
}
