import {fontChoice} from './fonts.mjs'

const f = (family,file,weight) => ({family,file,weight})
const sans = f('Inter Regular','Inter-Regular.ttf',400)
const bold = f('Inter Bold','Inter-Bold.ttf',700)
const heavy = f('Poppins Black','Poppins-Black.ttf',900)
const wide = f('Montserrat Black','Montserrat-Black.ttf',900)
const italic = f('Poppins SemiBold Italic','Poppins-SemiBoldItalic.ttf',600)
const serif = f('Instrument Serif','InstrumentSerif-Regular.ttf',400)
const serifItalic = f('Instrument Serif Italic','InstrumentSerif-Italic.ttf',400)
const editorial = f('Playfair Display Medium Italic','PlayfairDisplay-MediumItalic.ttf',500)
const polished = f('Bodoni Moda','BodoniModa-wght.ttf',600)
const round = fontChoice('Fredoka One')
const ink = fontChoice('Chewy')
const brush = fontChoice('Great Vibes')
const hand = fontChoice('Kalam',true)
const condensed = fontChoice('Anton')
const row = (font,scale,paint) => ({font,scale,...paint})
const gold = ['#fff88d','#ffe700','#eab600']
const lime = ['#f8ffaf','#ecff36','#c8f300']
const purple = ['#8016d8','#ec8dff','#9200e6']
const aqua = ['#b5fffb','#42e8ed','#00becf']
const flame = ['#ffed13','#ff8b0a','#ff2800']
const black = '#15100f'
const capsule = {radius:.42}
const gleam = ['#25201d00','#a447076b','#f98921']

// Samples exercise the same line layout and rendering path as editable captions.
const hooks = [
  ['hook-customer','Customer Favorite','Customer\nfavorite',0,[
    row(italic,1.75,{gradient:lime,stroke:'#faffb3',strokeWidth:.017,stretch:1.08}),
    row(bold,.82,{color:'#211f00',plate:'#ebff39',...capsule,x:.48,y:-.17}),
  ],{split:'first'}],
  ['hook-marketing','Marketing Strategy','best\nmarketing\nstrategy',1,[
    row(sans,.72,{x:-.42}),row(editorial,1.55,{gradient:['#ffffed','#ffffbe','#d9ff56'],glow:'#b3ed43'}),row(bold,.64,{x:.40,y:-.14}),
  ],{hookFrame:'marketing'}],
  ['hook-numbered-cards','Numbered Cards','rewrite your script\npace yourself\nthrow things away',0,[
    row(italic,.82),row(italic,.82),row(italic,.82),
  ],{cards:true,split:'balanced'}],
  ['hook-aesthetic','Aesthetic Script','Aesthetic\nfont',0,[
    row(brush,1.98,{color:'#dc235c',x:-.16}),row(italic,.92,{plate:'#ffed9d',color:'#35260e',glow:'#ffca47',x:.54,y:-.25}),
  ],{split:'first'}],
  ['hook-spin','Spin Wheel','SPIN\nWHEEL',1,[
    row(wide,1.40,{gradient:purple,glow:'#a31bf5',case:'upper',stretch:1.16}),row(wide,1.66,{gradient:[...purple].reverse(),glow:'#9b10ed',case:'upper',stretch:1.13,y:-.10}),
  ],{split:'first'}],
  ['hook-control-pink','Control · Pink','CONTROL',0,[
    row(wide,1.35,{gradient:['#fff1ff','#f9a3ff','#ff53c2','#ff9a6e'],glow:'#ec4cb8',case:'upper',stretch:1.30}),
  ]],
  ['hook-control-green','Control · Green','CONTROL',0,[
    row(wide,1.35,{gradient:['#d6ff95','#5fff77','#17ffc2'],gradientAcross:true,glow:'#20f797',case:'upper',stretch:1.30}),
  ]],
  ['hook-tested','Tried and Tested','TRIED\nand\nTESTED',2,[
    row(ink,1.36,{color:'#13cdb3',x:-.37}),row(hand,.92,{color:'#e0fff7',y:-.16}),row(ink,1.58,{color:'#10c7af',plate:'#12413e',angle:-8,x:.32}),
  ]],
  ['hook-checklist','Glowing Checklist','trade unused items\nsell a usable skill\nbuild an asset',0,[
    row(bold,.88),row(bold,.88),row(bold,.88),
  ],{list:true,split:'balanced',lineHeight:1.48}],
  ['hook-apartment','Apartment Deal','buy\nAPARTMENT\n25% discount',1,[
    row(sans,.66,{x:-.47,y:.26}),row(italic,1.52,{gradient:gold,glow:'#d6be1f',case:'upper',stretch:1.16}),row(bold,.58,{color:black,plate:'#ffec42',...capsule,x:.45,y:-.18}),
  ]],
  ['hook-condo','Favorite Condo','favorite\ncondo\nunit',1,[
    row(editorial,1.21,{x:-.38,y:.24}),row(round,1.79,{gradient:['#fff','#ecfcff','#73d6e6','#73d6e6'],stretch:1.16}),row(sans,.93,{x:.49,y:-.05}),
  ]],
  ['hook-routine','Daily Routine','daily\nRoutine',1,[
    row(polished,1.18,{x:-.49,y:.18}),row(round,1.59,{color:'#90c4df',stretch:1.12,x:.12,y:.14}),
  ],{split:'first'}],
  ['hook-reveal','Text Reveal','text reveal',0,[
    row(bold,1.37,{plateGradient:gleam,reveal:true,glow:'#d4843a'}),
  ]],
  ['hook-apartment-life','Apartment Life','life in\nApartment',1,[
    row(polished,1.03,{color:'#de5106',stroke:'#ff9814',strokeWidth:.018,x:-.23,y:.22}),row(ink,1.72,{color:'#ff9b12',angle:-2,stretch:1.09}),
  ],{split:'last'}],
  ['hook-formula','Common Formula','the common formula:\nSelling price\n×\nQuantity sold',1,[
    row(sans,.90),row(italic,.90,{color:'#ffa748'}),row(sans,.66,{color:'#ffc27a'}),row(italic,.90,{color:'#ffa748'}),
  ],{hookFrame:'formula',split:'balanced',lineHeight:.98}],
  ['hook-home','Home Tour','Home\nTOUR',1,[
    row(heavy,1.41,{color:'#ffdf9e',x:-.32,y:.10}),row(wide,1.87,{gradient:['#ffe4a0','#ffe4a0','#784421','#784421'],case:'upper',stretch:1.12,y:.22}),
  ],{roof:true,split:'first',lineHeight:1.46}],
  ['hook-user-content','User Generated','user\nGenerated\ncontent',1,[
    row(sans,.80,{x:-.44,y:.23}),row(bold,1.53,{color:'#d66a87',stretch:1.10}),row(bold,.99,{y:-.25}),
  ]],
  ['hook-get-ready','Get Ready','Get ready\nwith me',0,[
    row(brush,1.82,{color:'#fff1d1',stroke:'#fff1d1',strokeWidth:.028,x:-.12,y:.06}),row(polished,1.63,{color:'#b51e50',x:.17,y:-.18}),
  ]],
  ['hook-notable','Notable Moment','NOTABLE\nmoment',0,[
    row(condensed,2.09,{gradient:['#ff3e56','#ff1640','#b60027','#420913'],case:'upper',stretch:1.09}),row(serifItalic,1.04,{color:'#fff5f5',x:.18,y:-.34}),
  ],{split:'first'}],
  ['hook-correction','Red Strike','wrong statement',0,[
    row(bold,1.03,{color:'#fa6e76',strike:'#eb263b'}),
  ]],
  ['hook-premium','Premium','PREMIUM',0,[
    row(wide,1.64,{gradient:['#fff099','#ee5925','#b8141c'],stroke:'#ffb277',strokeWidth:.013,stretch:1.19,case:'upper'}),
  ]],
  ['hook-worth','Worth $999','WORTH $999',0,[
    row(wide,1.28,{gradient:['#72e91d','#dcff68','#c3f290'],gradientAcross:true,ghost:'$ $ $ $',case:'upper',stretch:1.14}),
  ]],
  ['hook-everyone','Everyone Talks',"here’s the part\nEVERYONE\ntalk about",1,[
    row(sans,.90,{justify:true,y:.11}),row(wide,1.35,{gradient:['#abcfac','#d5e9bf','#eff7d8'],case:'upper',stretch:1.11}),row(sans,.88,{justify:true,y:-.14}),
  ]],
  ['hook-short-form','Short Form','short form\nContent',1,[
    row(editorial,1.06,{x:.30,y:.30}),row(bold,1.84,{gradient:flame,glow:'#e43c05',stretch:1.08,y:-.01}),
  ],{split:'last'}],
  ['hook-insert','Text Insert','text\nInsert',1,[
    row(brush,1.52,{x:-.14,y:.30}),row(heavy,1.95,{gradient:['#bc10d2','#e551fb','#ffc8ff','#a600de'],gradientAcross:true,stretch:1.1}),
  ],{split:'first'}],
  ['hook-exactly','Exactly What You Need','this is\nexactly\nwhat you\nneed.',3,[
    row(bold,1.01,{color:'#fff9e0',x:-.19}),row(bold,1.42,{color:'#fff9e0'}),row(bold,.96,{color:'#fff9e0',x:-.05}),row(bold,1.59,{gradient:gold,y:-.10}),
  ],{split:'balanced',lineHeight:1}],
  ['hook-income','Monthly Income','$100K\nper month',0,[
    row(condensed,2.27,{gradient:['#ffe158','#ffcb1c','#ffe875','#ffcc2d'],glow:'#784609',case:'upper',stretch:1.08}),row(bold,.59,{plate:'#302719ee',...capsule,y:-1.72,glow:'#ffffff'}),
  ],{split:'first'}],
  ['hook-key','Key Highlights','key\nHIGHLIGHTS',1,[
    row(brush,1.36,{color:'#ffd052',x:-.53,y:.38}),row(serif,1.68,{color:'#eee5c5',case:'upper',stretch:1.1}),
  ],{split:'first'}],
  ['hook-ugc','UGC Aesthetic','UGC\naesthetic\nfont',1,[
    row(fontChoice('Josefin Sans'),1.19,{color:'#fff6de',case:'upper'}),row(polished,1.24,{color:'#fff6de',y:-.14}),row(brush,1.66,{color:'#91c4de',y:-.44}),
  ]],
  ['hook-blue-highlight','Blue Highlight','highlights',0,[
    row(bold,1.33,{plateGradient:['#155d78','#2b89ab','#166c86'],selection:true}),
  ]],
  ['hook-aqua','Aqua Color','Aqua\ncolor',0,[
    row(polished,1.88,{gradient:aqua,gradientAcross:true,x:-.18}),row(serifItalic,1.11,{curve:true,x:.56,y:-1.42}),
  ],{split:'first'}],
]

export const hookPresets = Object.fromEntries(hooks.map(([name,label,sample,focus,rows,options]) => [name,{
  name,label,sample,description:label + ' typography treatment.',
  size:7.5,color:'#fffafa',font:bold,case:'sentence',wideScale:1.18,lineHeight:options?.lineHeight ?? 1.08,
  letterSpacing:-.038,position:{x:50,y:70,marginX:7},
  page:{maxLines:4},anim:{type:'studio-reference'},
  emphasis:{color:rows[focus].gradient?.[1] || rows[focus].color || '#ffffff'},
  reference:{focus,rows,hook:true, ...options},
}]))
