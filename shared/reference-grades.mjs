const adjustmentNames = ['Brightness','Contrast','Saturation','Brilliance','Sharpness','Clarity',
  'Highlights','Shadows','Whites','Blacks','Temperature','Hue']

const recipes = [
  ['roadside-teal','01 · Roadside Teal',['Badbunny','Green Orange','Clear'],[-7,-4,-4,-20,30,20,-10,7,6,-5,-5,-4]],
  ['portrait-glow','02 · Portrait Glow',['Glow','Clear','Clear II'],[2,4,-5,-20,40,30,-7,6,4,-5,3,-4]],
  ['alpine-meadow','03 · Alpine Meadow',['Clear','Clear II','Green Lake'],[1,2,-4,-30,40,25,-7,6,4,-5,-2,-4]],
  ['evergreen-detail','04 · Evergreen Detail',['Clear','Clear II'],[2,3,-5,-15,30,25,-3,6,4,-5,-3,-3]],
  ['bluewater-tan','05 · Bluewater Tan',['Tan','Clear','Clear II'],[2,5,-4,-20,40,25,-7,3,5,-5,-3,-2]],
  ['forest-vivid','06 · Forest Vivid',['Clear','Clear II','Tan'],[7,2,5,-25,40,25,-10,10,7,-5,-4,-5]],
  ['highland-rail','07 · Highland Rail',['HD Pet','Tan','Clear II'],[4,2,3,-30,25,20,-7,6,4,-4,-2,-3]],
  ['tropical-parrot','08 · Tropical Parrot',['Clear II','HD Pet'],[4,6,6,-30,30,15,-7,4,5,-4,-5,-4]],
]

const grades = new Map(recipes.map(([slug,name,filters,values])=>['ref-grade-'+slug,{
  name,filters,values,adjustments:adjustmentNames.map((label,index)=>[label,values[index]]),
}]))
export const referenceGrade = id => grades.get(id)
export const referenceGradeItems = [...grades].map(([id,recipe])=>[id,recipe.name])

// RGB response for each reference look. These curves are local interpretations of the named filters.
const looks = {
  Badbunny: {contrast:1.09,mids:-.02,shadow:[-.025,.019,.034],light:[.014,.009,-.008]},
  'Green Orange': {contrast:1.12,mids:-.009,shadow:[-.033,.032,.014],light:[.046,.016,-.025]},
  Clear: {contrast:1.055,mids:.016,shadow:[-.006,.003,.011],light:[.005,.004,0]},
  'Clear II': {contrast:1.065,mids:.009,shadow:[-.017,.011,.028],light:[-.003,.009,.022]},
  Glow: {contrast:.965,mids:.059,shadow:[.024,.007,.013],light:[.07,.030,-.014]},
  'Green Lake': {contrast:1.135,mids:.007,shadow:[-.024,.039,.012],light:[-.014,.053,.007]},
  Tan: {contrast:1.065,mids:.019,shadow:[.019,.003,-.024],light:[.06,.025,-.033]},
  'HD Pet': {contrast:1.13,mids:.014,shadow:[-.013,.009,.007],light:[.027,.013,-.004]},
}
const clamp = n => Math.max(0,Math.min(1,n))
const fixed = n => Number(n.toFixed(4))

export function referenceGradeFilter(id, key, amount=1) {
  const grade=referenceGrade(key)
  if(!grade || amount<=0)return ''
  const [brightness,contrast,saturation,brilliance,sharpness,clarity,highlights,shadows,whites,blacks,temperature,hue]=grade.values
  const curves=['R','G','B'].map((channel,index)=>{
    const values=Array.from({length:33},(_,i)=>{
      const source=i/32
      let v=source
      for(const filter of grade.filters){
        const look=looks[filter]
        const shadow=(1-v)**2,light=v**2
        v=clamp(.5+(v-.5)*look.contrast+look.mids*4*v*(1-v)+look.shadow[index]*shadow+look.light[index]*light)
      }
      const center=4*v*(1-v)
      const offset=brightness*.004+brilliance*.003*center+
        highlights*.003*v**3+shadows*.004*(1-v)**3+whites*.004*v**7+blacks*.004*(1-v)**7+
        temperature*[.0027,.00035,-.0031][index]*(.35+.65*center)
      const adjusted=clamp(.5+(v-.5)*(1+contrast*.006)+offset+clarity*.007*(v-.5)*center)
      return fixed(source+(adjusted-source)*amount)
    })
    return `<feFunc${channel} type="table" tableValues="${values.join(' ')}"/>`
  }).join('')
  const sharp=fixed((sharpness*.0045+clarity*.0015)*amount)
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feComponentTransfer>${curves}</feComponentTransfer>
    <feColorMatrix type="saturate" values="${fixed(1+(saturation*.011+.045*grade.filters.length)*amount)}"/>
    <feColorMatrix type="hueRotate" values="${fixed(hue*.65*amount)}"/>
    <feConvolveMatrix order="3" kernelMatrix="0 ${-sharp} 0 ${-sharp} ${fixed(1+4*sharp)} ${-sharp} 0 ${-sharp} 0" edgeMode="duplicate" preserveAlpha="true"/>
  </filter>`
}
