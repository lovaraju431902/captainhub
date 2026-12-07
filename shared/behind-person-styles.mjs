import {fontChoice} from './fonts.mjs'

const italic={family:'Instrument Serif Italic',file:'InstrumentSerif-Italic.ttf',weight:400}
const fonts={
  bold:fontChoice('Archivo Black'), rounded:fontChoice('Chewy'), serif:fontChoice('Bodoni Moda'),
  condensed:fontChoice('Anton'), script:fontChoice('Kaushan Script'), display:fontChoice('Bangers'),
  tilt:italic, pixel:fontChoice('Rubik Burned'), text:fontChoice('Inter',true),
}
const styles=[
  ['sprayline','Sprayline','TEN','years into editing','rounded',['#ff522e','#ff1515','#d2050e'],{angle:-4,stroke:'#ff312b',strokeWidth:.05}],
  ['golden-hour','Golden Hour','BEST','your ideas','serif',['#fff8b4','#ffe58c','#c99038'],{sheen:true},'#fff3aa'],
  ['ghostline','Ghostline','action.','come before','bold',['#ffffff','#bfc5d0'],{stroke:'#1b2037',strokeWidth:.02}],
  ['lime-swipe','Lime Swipe','clever','make the point','script',['#243406','#172700'],{plate:'#a8ff33',reveal:true},'#dcff9c'],
  ['monument','Monument','PROGRESS','into everyday','condensed',['#c5ff40','#7df000'],{sheen:true}],
  ['sunburst','Sunburst','THREE','tricks to try first','condensed',['#fff33f','#ffd800'],{echo:'#7d5e00',sheen:true},'#fff196'],
  ['crimson','Crimson','system','the whole picture','serif',['#ff4930','#d30816'],{},'#ffe1dc'],
  ['gatekeep','Gatekeep','done','I’m just getting started','script',['#77a5ff','#273bbb'],{angle:-5},'#e2e7ff'],
  ['retro-cut','Retro Cut','CHANGE','change the rhythm','pixel',['#ff9cbf','#f44191'],{stroke:'#5a134a',strokeWidth:.03}],
  ['sticker-depth','Sticker Depth','KEY','make the difference','display',['#ffbc62','#f76228'],{shear:-7}],
  ['calligraph','Calligraph','makes','good typography','script',['#7ba5ff','#2341ce'],{angle:-6}],
  ['soundwave','Soundwave','Turn','up the volume','rounded',['#b4d46c','#6b832c'],{},'#d8eea5'],
  ['signal','Signal','CHOICE','one bright idea','bold',['#c1ff42','#7ce20b'],{glow:'#7cff3a80'}],
  ['kumar','Kumar','POINT','a strong point','serif',['#ff754d','#c7321e'],{echo:'#5a271d'}],
  ['deep-focus','Deep Focus','DEPTH','makes a difference','condensed',['#ffffff','#c3ced9'],{},'#e1f2ff'],
  ['eclipse','Eclipse','IDEA','the clearest idea','condensed',['#fff76b','#ffe100'],{plate:'#faf08677',radius:.12}],
  ['tall-bevel','Tall Bevel','FORCE','arrive with purpose','condensed',['#ff755c','#cf141a','#710c11'],{stroke:'#ffd4bc',strokeWidth:.026,depth:'#721019',sheen:true}],
  ['tailored-type','Tailored Type','MAN','a well dressed','serif',['#fff4db','#efc89b'],{sheen:true},'#f8bdaf'],
  ['purple-stack','Purple Stack','25+','viral hooks','bold',['#d1baff','#8055ff'],{depth:'#5332a7',sheen:true}],
]

export const behindPersonPresets=Object.fromEntries(styles.map(([id,label,headline,subline,font,gradient,paint,captionColor],index)=>{
  const name='depth-'+id
  return [name,{
    name,label,sample:headline+'\n'+subline,description:'A '+label.toLowerCase()+' headline behind the speaker with a separate foreground caption.',
    demo:index%3, size:6.8,color:'#fffdf8',font:fonts.text,case:'sentence',wideScale:1.1,
    position:{x:50,y:50,marginX:4},lineHeight:1.05,letterSpacing:-.015,
    anim:{type:'studio-reference'},emphasis:{color:gradient[0]},shadow:{x:0,y:.05,blur:.12,color:'#201825b0'},
    reference:{focus:0,split:'first',measureRows:true,hook:true,rows:[
      {font:fonts[font],scale:2.32,gradient,behind:true,anchorY:33,...paint},
      {font:font==='serif'||font==='script'?italic:fonts.text,scale:.77,color:captionColor||'#fffdf8',anchorY:68},
    ]},
  }]
}))
