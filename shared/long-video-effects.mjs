import {referenceGradeItems} from './reference-grades.mjs'

const grades = [
  ['emerald-lake','Emerald Lake',{contrast:1.17,saturate:1.43,hue:-9,brightness:.98,tint:'linear-gradient(160deg,#045cbc,#009144 80%)',opacity:.12}],
  ['alpine-blue','Alpine Blue',{contrast:1.19,saturate:1.29,hue:8,tint:'linear-gradient(#0873db,transparent 73%)',opacity:.22}],
  ['deep-forest','Deep Forest',{contrast:1.24,saturate:1.18,brightness:.88,hue:-13,tint:'#103b25',opacity:.10}],
  ['meadow-pop','Meadow Pop',{contrast:1.12,saturate:1.55,brightness:1.07,hue:-4,tint:'linear-gradient(170deg,transparent 25%,#65a909)',opacity:.14}],
  ['glacier-teal','Glacier Teal',{contrast:1.13,saturate:1.06,hue:14,brightness:1.04,tint:'#52bfd2',opacity:.13}],
  ['golden-pines','Golden Pines',{contrast:1.13,saturate:1.13,sepia:.22,tint:'radial-gradient(ellipse at 86% 20%,#ffe6a1,transparent 70%)',opacity:.25}],
  ['amber-dusk','Amber Dusk',{contrast:1.19,saturate:.94,brightness:.90,sepia:.33,tint:'#ad4e22',opacity:.14}],
  ['misty-fern','Misty Fern',{contrast:.87,saturate:.83,brightness:1.04,hue:-8,tint:'#88aca0',opacity:.20}],
  ['ocean-ink','Ocean Ink',{contrast:1.27,saturate:.95,brightness:.87,hue:16,tint:'#063e82',opacity:.14}],
  ['cinema-teal-gold','Teal & Gold',{contrast:1.21,saturate:1.17,sepia:.09,tint:'linear-gradient(145deg,#00869b,transparent 54%,#ff9d42)',opacity:.19}],
  ['silver-summit','Silver Summit',{contrast:1.17,saturate:.42,brightness:1.02,tint:'#91aac8',opacity:.12}],
  ['earth-matte','Earth Matte',{contrast:.91,saturate:.73,brightness:1.03,sepia:.21,tint:'#8b6851',opacity:.16}],
]

const film = [
  ['super-eight','Super 8 Reel',{contrast:1.14,saturate:.82,sepia:.28,grain:.33,gate:.55,tint:'radial-gradient(ellipse,transparent 31%,#29160a 100%)',opacity:.36}],
  ['vhs-wash','VHS Wash',{contrast:.86,saturate:.72,blur:1.5,gate:.36,tint:'repeating-linear-gradient(0deg,#34216450 0 2px,transparent 2px 5px)',opacity:.46}],
  ['dusty-negative','Dusty Negative',{contrast:.92,saturate:.59,sepia:.16,grain:.50,tint:'#aaa18c',opacity:.17}],
  ['silver-halide','Silver Halide',{contrast:1.25,saturate:0,grain:.30,tint:'radial-gradient(ellipse,transparent 33%,#171719 100%)',opacity:.38}],
  ['amber-light-leak','Amber Light Leak',{drift:.52,tint:'linear-gradient(112deg,#f46725 0%,#eaa65e 10%,transparent 42%)',opacity:.56}],
  ['rose-light-leak','Rose Light Leak',{drift:.68,tint:'radial-gradient(ellipse at 95% 18%,#ffe0a0 1%,#f4558f 24%,transparent 63%)',opacity:.54}],
  ['reel-flicker','Reel Flicker',{contrast:1.08,saturate:.79,grain:.24,flicker:.08,tint:'radial-gradient(ellipse,transparent 48%,#1d120d 100%)',opacity:.31}],
  ['film-gate','Film Gate',{gate:1,grain:.15,bars:.065,tint:'radial-gradient(ellipse,transparent 58%,#100d0a)',opacity:.31}],
  ['projector-dust','Projector Dust',{grain:.39,flicker:.035,tint:'radial-gradient(ellipse at 48% 46%,#eec69665,transparent 65%)',opacity:.35}],
  ['letterbox-cinema','Cinema Letterbox',{bars:.115,contrast:1.10,saturate:.91,tint:'#152633',opacity:.08}],
  ['velvet-projection','Velvet Projection',{contrast:1.18,saturate:.75,grain:.24,drift:.36,tint:'radial-gradient(ellipse at 27% 19%,#a7487766,transparent 62%,#171025 100%)',opacity:.47}],
  ['porcelain-halation','Porcelain Halation',{brightness:1.07,contrast:.91,saturate:.82,blur:.75,tint:'radial-gradient(ellipse at 77% 15%,#fff0c969,transparent 65%)',opacity:.51}],
]

const nature = [
  ['forest-sun-rays','Forest Sun Rays',{saturate:1.16,drift:.28,tint:'conic-gradient(from 125deg at 90% 0%,transparent 0deg,#ffe1a270 12deg,transparent 20deg,#fff4c669 32deg,transparent 44deg)',opacity:.55}],
  ['volumetric-haze','Volumetric Haze',{contrast:.92,brightness:1.08,drift:.42,tint:'linear-gradient(6deg,#d2ece9ab,transparent 68%)',opacity:.48}],
  ['waterfall-mist','Waterfall Mist',{brightness:1.06,saturate:.89,drift:.49,tint:'radial-gradient(ellipse at 29% 66%,#dcf7f5b8,transparent 65%)',opacity:.51}],
  ['mountain-vignette','Mountain Vignette',{contrast:1.12,saturate:1.15,tint:'radial-gradient(ellipse at 50% 43%,transparent 37%,#061912 100%)',opacity:.46}],
  ['golden-canopy-glow','Golden Canopy Glow',{sepia:.11,saturate:1.18,drift:.26,tint:'radial-gradient(ellipse at 78% 19%,#ffeeb6 0%,#e8b86c99 21%,transparent 58%)',opacity:.38}],
  ['river-shimmer','River Shimmer',{contrast:1.08,saturate:1.16,drift:.71,tint:'repeating-linear-gradient(169deg,transparent 0 15%,#90e7ff44 17%,transparent 22%)',opacity:.36}],
  ['rainy-valley','Rainy Valley',{saturate:.84,brightness:.91,drift:.45,tint:'repeating-linear-gradient(104deg,transparent 0 14px,#9dcbd92e 16px,transparent 18px 30px)',opacity:.56}],
  ['moonlit-wood','Moonlit Wood',{contrast:1.20,saturate:.76,brightness:.82,drift:.27,tint:'linear-gradient(148deg,#8eb9f478,transparent 55%,#0b1734)',opacity:.32}],
  ['glacial-drift','Glacial Drift',{saturate:.84,contrast:1.11,drift:.54,tint:'linear-gradient(164deg,#91caff6b,transparent 45%,#16295199)',opacity:.41}],
]

export const longEffectGroups = [{id:'references',label:'Reference filters',items:referenceGradeItems},...[
  ['grades','Color grading',grades],
  ['film','Film & overlays',film],
  ['nature','Cinematic nature',nature],
].map(([id,label,presets])=>({id,label,items:presets.map(([type,name])=>[type,name])}))]

const presets = new Map([...grades,...film,...nature].map(([id,,look])=>[id,look]))
export const gradeIds = new Set([...referenceGradeItems,...grades].map(([id])=>id))
export const longEffectIds = new Set([...presets.keys(),...referenceGradeItems.map(([id])=>id)])
export const longEffectLook = type => presets.get(type)
export const usesFilmGrain = type => type==='film-grain' || Boolean(presets.get(type)?.grain)
