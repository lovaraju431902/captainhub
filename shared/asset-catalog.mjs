import {canvasBackgrounds} from './canvas-backgrounds.mjs'
import {entrances, exits} from './caption-transitions.mjs'
import {soundPresets} from './caption-sounds.mjs'
import {fontChoice,typefaces,teluguFontFiles} from './fonts.mjs'
import {layouts,videoEffects} from './video-effects.mjs'
import {catalog} from './styles.mjs'

export const assetCategories = [
  ['png','PNG overlays'],['video','Video clips'],['music','Music'],['sfx','Sound effects'],
  ['background','Backgrounds'],['transition','Transitions'],['font','Fonts'],['green-screen','Green screens'],
  ['layout','Layouts'],['effect','Video effects'],['template','Caption templates'],
]
export const assetCategoryIds = new Set(assetCategories.map(([id])=>id))
const slug = name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const asset=(category,id,name,folder,extra={})=>({
  id:category+'/'+id,category,name,folder,teluguish:'',aliases:[],tags:[],emotions:[],format:'Preset',...extra,
})
export const builtinAssets=[
  asset('png','hen','Hen','Animals / Farm',{teluguish:'Kodi',aliases:['kodi','kodi bomma','కోడి','chicken','farm bird','murgi'],
    tags:['hen','animal','bird','farm','explainer'],emotions:['playful','curious'],format:'PNG',path:'/asset-library/hen-kodi.png',sound:'soft-tap'}),
  asset('png','duck','Duck','Animals / Farm',{teluguish:'Baatu',aliases:['baatu','bathu','బాతు','duckling'],
    tags:['animal','bird','water'],emotions:['playful'],format:'PNG',path:'/asset-library/duck-baatu.png',sound:'bubble-pop'}),
  asset('png','idea-bulb','Idea bulb','Symbols / Ideas',{teluguish:'Alochana',aliases:['alochana','ఆలోచన','idea','tip','light bulb'],
    tags:['idea','explainer','education','tip'],emotions:['curious','positive'],format:'PNG',path:'/asset-library/idea-alochana.png',sound:'tiny-chime'}),
  asset('music','quiet-pulse','Quiet Pulse','Instrumentals / Calm',{teluguish:'Prashantham',aliases:['calm','ambient','documentary','prashantham'],
    tags:['calm','instrumental','background music','explainer'],emotions:['calm','thoughtful'],format:'WAV',path:'/asset-library/quiet-pulse.wav',loop:true}),
  asset('video','creator-story','Studio creator','People / Interviews',{teluguish:'Interview',aliases:['interview','podcast','speaker','talking'],
    tags:['interview','host','podcast'],emotions:['thoughtful'],format:'MP4',path:'/style-demos/reel-0.mp4',preview:'/style-demos/reel-0.webp'}),
  asset('video','creator-broll','Creator B-roll','People / Interviews',{aliases:['creator','presenter','b-roll'],tags:['person','presenter'],format:'MP4',path:'/style-demos/reel-1.mp4',preview:'/style-demos/reel-1.webp'}),
  asset('green-screen','attention-marker','Attention marker','Compositing / Graphics',{teluguish:'Gamanika',aliases:['green screen','pointer','marker','gamanika'],
    tags:['chroma','attention','pointer'],emotions:['energetic'],format:'MP4',path:'/asset-library/attention-green.mp4',preview:'/asset-library/idea-alochana.png'}),
  ...soundPresets.map(({id,label,group})=>asset('sfx',id,label,group,{tags:[group,label],engineId:id,format:'WAV'})),
  ...canvasBackgrounds.map(bg=>asset('background',bg.id,bg.name,bg.group,{tags:[bg.type],colors:[bg.base,bg.ink,bg.accent],engineId:bg.id})),
  ...[['Entrance',entrances,'in'],['Exit',exits,'out']].flatMap(([name,choices,phase])=>
    choices.map(([id,label])=>asset('transition',phase+'-'+id,label,name,{engineId:id,phase,tags:[name,'motion']}))),
  ...typefaces.map(name=>{const {file}=fontChoice(name),regional=teluguFontFiles.has(file)
    return asset('font',slug(name),name,regional?'Regional / Telugu':'Display and text',{tags:regional?['telugu','తెలుగు']:['latin'],
      teluguish:regional?name:'',format:file.split('.').pop().toUpperCase(),path:'/builtin-fonts/'+encodeURIComponent(file),engineId:name})}),
  ...layouts.map(([id,name])=>asset('layout',id,name,'Video layouts',{tags:[name,'composition'],engineId:id})),
  ...videoEffects.map(([id,name])=>asset('effect',id,name,'Video effects',{tags:[name,'effect'],engineId:id})),
  ...catalog.map(({id,label,group})=>asset('template',id,label,group??'Original',{tags:[group??'Original','captions'],engineId:id})),
]
export const assetById=new Map(builtinAssets.map(entry=>[entry.id,entry]))
export const normalizeAssetText=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
const noise=new Set(['a','an','the','add','insert','put','show','use','overlay','png','image','second','seconds','sec','at','in','on',
  'lo','ki','oka','addchey','chey','cheyyi','pettu','petti','video','clip','sfx','music','and','with'])
export function rankAssets(assets,{q='',category,folder,emotion,requireMatch=false}={}){
  const tokens=normalizeAssetText(q).split(' ').filter(token=>!noise.has(token)&&!/^[0-9]+$/.test(token)&&token.length)
  return assets.flatMap(entry=>{
    if(category&&entry.category!==category||folder&&entry.folder!==folder||emotion&&!entry.emotions?.includes(emotion))return []
    const primary=normalizeAssetText([entry.name,entry.teluguish,...entry.aliases??[]].join(' '))
    const related=normalizeAssetText([entry.folder,...entry.tags??[],...entry.emotions??[]].join(' '))
    const score=tokens.reduce((total,token)=>total+((' '+primary+' ').includes(' '+token+' ')?10:
      primary.includes(token)?4:(' '+related+' ').includes(' '+token+' ')?3:related.includes(token)?1:0),0)
    return ((tokens.length||requireMatch)&&!score)?[]:[{entry,score}]
  }).sort((a,b)=>b.score-a.score).map(item=>item.entry)
}

export function promptTimestamp(text) {
  const clock=/\b(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?\b/.exec(text)
  if(clock&&clock[2].length===1&&/\bsecs?\b/i.test(text))return Math.round(Number(clock[1]+'.'+clock[2])*1000)
  if(clock&&Number(clock[2])<60)return Math.round((Number(clock[1])*60+Number(clock[2])+Number('0.'+(clock[3]??0)))*1000)
  const seconds=/\b(?:at|in|daggara)\s+(\d+(?:\.\d+)?)\s*(?:sec(?:ond)?s?|s)\b/i.exec(text)
  return seconds?Math.round(Number(seconds[1])*1000):undefined
}
