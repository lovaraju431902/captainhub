// Representative native-script labels for the 22 Eighth Schedule languages.
export const regionalLanguages = [
  ['te','Telugu','Telugu','మీ క్యాప్షన్|చాలా బాగుంటుంది.'],
  ['hi','Hindi','Devanagari','आपकी कहानी|आपकी आवाज़'],
  ['ta','Tamil','Tamil','உங்கள் கதை|உங்கள் குரல்'],
  ['bn','Bengali','Bengali','আপনার গল্প|আপনার কণ্ঠ'],
  ['mr','Marathi','Devanagari','तुमची गोष्ट|तुमचा आवाज'],
  ['ur','Urdu','Nastaliq Urdu','آپ کی کہانی|آپ کی آواز'],
  ['gu','Gujarati','Gujarati','તમારી વાર્તા|તમારો અવાજ'],
  ['kn','Kannada','Kannada','ನಿಮ್ಮ ಕಥೆ|ನಿಮ್ಮ ಧ್ವನಿ'],
  ['ml','Malayalam','Malayalam','നിങ്ങളുടെ കഥ|നിങ്ങളുടെ ശബ്ദം'],
  ['or','Odia','Oriya','ଆପଣଙ୍କ କାହାଣୀ|ଆପଣଙ୍କ ସ୍ୱର'],
  ['pa','Punjabi','Gurmukhi','ਤੁਹਾਡੀ ਕਹਾਣੀ|ਤੁਹਾਡੀ ਆਵਾਜ਼'],
  ['as','Assamese','Bengali','আপোনাৰ কাহিনী|আপোনাৰ মাত'],
  ['brx','Bodo','Devanagari','बर’ राव|बर’ सल’'],
  ['doi','Dogri','Devanagari','डोगरी भाशा|मेरी क्हानी'],
  ['ks','Kashmiri','Nastaliq Urdu','کٲشُر زَبان|میٛانۍ کَتھ'],
  ['kok','Konkani','Devanagari','कोंकणी भास|म्हजी कथा'],
  ['mai','Maithili','Devanagari','मैथिली भाषा|हमर कथा'],
  ['mni','Manipuri','Meetei Mayek','ꯃꯤꯇꯩꯂꯣꯟ|ꯃꯤꯇꯩ ꯃꯌꯦꯛ'],
  ['ne','Nepali','Devanagari','तपाईंको कथा|तपाईंको आवाज'],
  ['sa','Sanskrit','Devanagari','संस्कृतभाषा|मम कथा'],
  ['sat','Santali','Ol Chiki','ᱥᱟᱱᱛᱟᱲᱤ ᱯᱟᱹᱨᱥᱤ|ᱟᱵᱚᱣᱟᱜ ᱠᱟᱛᱷᱟ'],
  ['sd','Sindhi','Nastaliq Urdu','سنڌي ٻولي|منهنجي ڪهاڻي'],
]
export const regionalFamily = script => 'Noto ' + (script === 'Nastaliq Urdu' ? script : 'Sans ' + script)

const sans = {family:'Inter Bold',file:'Inter-Bold.ttf',weight:700}
const heavy = {family:'Inter Black',file:'Inter-Bold.ttf',weight:900}
const light = {family:'Inter Medium',file:'Inter-Medium.ttf',weight:500}
const row = (scale,font,paint = {}) => ({scale,font,...paint})
const yellow = {color:'#ffe018'}
const purple = {color:'#ba32ff',glow:'#a124ff'}
const red = {color:'#ff514b',glow:'#ff312e'}
const designs = [
  ['regional-clean','Clean',1,[row(.67,light),row(1.18,heavy,yellow)]],
  ['regional-shadow','Hard Shadow',0,[row(1.15,heavy,{...yellow,hardShadow:true})]],
  ['regional-magazine','Time Magazine',1,[row(.65,light,{y:.26}),row(1.65,heavy,{color:'#ff5659',y:-.47})]],
  ['regional-multiline','Multiline',0,[row(1.26,heavy,yellow),row(.69,light),row(1.03,heavy,{color:'#ff45ca'})]],
  ['regional-choice','Auto Cap Choice',1,[row(1,heavy),row(1.03,heavy,{color:'#63caff',x:-.08}),row(1.2,heavy,{...yellow,x:.07})]],
  ['regional-classic','Classic',0,[row(.95,heavy,{color:'#16101d',plate:'#ffffff',radius:.20})]],
  ['regional-purple','Purple Glow',1,[row(.60,light),row(1.17,heavy,purple)]],
  ['regional-gradient','Gradient Vibe',1,[row(.62,light),row(1.19,heavy,{gradient:['#edffad','#d6ec20','#e7a934']})]],
  ['regional-blockbuster','Blockbuster',0,[row(1.38,heavy,red),row(.73,light,{y:-.39})]],
]
export const regionalPresets = Object.fromEntries(designs.map(([name,label,focus,rows]) => [name,{
  name,label,description:'Native-script captions with the ' + label.toLowerCase() + ' treatment.',
  size:7,font:sans,case:'sentence',color:'#ffffff',
  wideScale:1.1,lineHeight:1.26,letterSpacing:0,
  position:{x:50,y:73,marginX:7},
  page:{maxLines:3},anim:{type:'studio-reference'},
  emphasis:{color:rows[focus].color ?? rows[focus].gradient?.[1] ?? '#ffffff'},
  reference:{focus,rows,regional:true,build:name !== 'regional-classic',karaoke:name === 'regional-classic'},
}]))

export function regionalSample(language,style) {
  const words = language[3].split('|').join(' ').split(/\s+/u)
  if (style.reference.rows.length === 1) return [words.join(' ')]
  if (style.reference.rows.length === 2) return language[3].split('|')
  return [words[0],words.slice(1,-1).join(' '),words.at(-1)].filter(Boolean)
}
