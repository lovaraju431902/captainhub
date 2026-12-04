import {z} from 'zod'
import {fontChoice,typefaces} from './fonts.mjs'

const color=z.string().regex(/^#[0-9a-f]{6}$/i)
const row=z.object({
  font:z.enum(typefaces), bold:z.boolean(), scale:z.number().min(.35).max(2.8),
  color, gradient:z.array(color).min(2).max(5).optional(), gradientAcross:z.boolean().optional(),
  stroke:color.optional(), strokeWidth:z.number().min(0).max(.14).optional(),
  glow:color.optional(), sheen:z.boolean().optional(), depth:color.optional(),
  depthScale:z.number().min(0).max(.48).optional(), distressed:z.boolean().optional(),
  stretch:z.number().min(.6).max(1.8).optional(), shear:z.number().min(-24).max(24).optional(),
  angle:z.number().min(-12).max(12).optional(), x:z.number().min(-.5).max(.5).optional(),
  y:z.number().min(-.65).max(.65).optional(), separation:z.number().min(-.65).max(.5).optional(),
  plate:color.optional(), plateGradient:z.array(color).min(2).max(5).optional(), plateSheen:z.boolean().optional(),
})
export const referenceDesignSchema=z.object({
  rows:z.array(row).min(1).max(4), focus:z.number().int().min(0).max(3),
  split:z.enum(['balanced','first','last']), sample:z.string().trim().min(1).max(120),
}).refine(design=>design.focus<design.rows.length,'Invalid headline row')

export function referenceTypography(design) {
  return {...design,measureRows:true,rows:design.rows.map(({font,bold,...paint})=>({...paint,font:fontChoice(font,bold)}))}
}
