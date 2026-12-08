import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto'
import {z} from 'zod'
import {db} from './db.mjs'
import {AppError} from './media.mjs'
import {creditPacks} from '../shared/billing.mjs'

const key=process.env.RAZORPAY_KEY_ID?.trim()
const secret=process.env.RAZORPAY_KEY_SECRET?.trim()
const webhookSecret=process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
export const checkoutReady=Boolean(key && secret && webhookSecret)
const checkoutMode=key?.startsWith('rzp_test_')?'test':'live'
const packId=z.enum(creditPacks.map(pack=>pack.id))
const verifyInput=z.object({orderId:z.string().max(80),paymentId:z.string().regex(/^pay_[a-zA-Z0-9]+$/),signature:z.string().length(64)})
async function razorpay(endpoint,body) {
  const response=await fetch('https://api.razorpay.com/v1/'+endpoint,{
    method:body?'POST':'GET',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/json'},
    body:body && JSON.stringify(body),
  }).catch(()=>null)
  if (!response?.ok) throw new AppError(502,'Razorpay is temporarily unavailable. Try again shortly.')
  return response.json()
}
function signed(secret,message,signature) {
  if (typeof signature!=='string' || !/^[a-f0-9]{64}$/i.test(signature)) return false
  return timingSafeEqual(createHmac('sha256',secret).update(message).digest(),Buffer.from(signature,'hex'))
}
export async function debitCredits(tx,req,credits) {
  if (!credits || req.isAdmin) return 0
  const charged=await tx.user.updateMany({where:{id:req.user.id,creditBalance:{gte:credits}},data:{creditBalance:{decrement:credits}}})
  if (!charged.count) throw new AppError(402,`This action needs ${credits} credits. Add credits from Billing.`)
  return credits
}
export async function refundJobCredits(tx,id) {
  const job=await tx.job.findUnique({where:{id},include:{project:{select:{userId:true}}}})
  if (!job?.creditCost || job.creditRefunded || !['failed','cancelled'].includes(job.state)) return
  const refund=await tx.job.updateMany({where:{id,creditRefunded:false,state:{in:['failed','cancelled']}},data:{creditRefunded:true}})
  if (refund.count) await tx.user.update({where:{id:job.project.userId},data:{creditBalance:{increment:job.creditCost}}})
}
export async function balance(userId,tx=db) {
  return (await tx.user.findUniqueOrThrow({where:{id:userId},select:{creditBalance:true}})).creditBalance
}
async function creditPayment(order,payment) {
  if (payment.order_id!==order.providerOrderId || payment.amount!==order.amount || payment.currency!=='INR' || payment.status!=='captured') {
    throw new AppError(409,'Payment has not been captured for this order. Check again shortly.')
  }
  return db.$transaction(async tx=>{
    const changed=await tx.creditOrder.updateMany({where:{id:order.id,paymentId:null},data:{paymentId:payment.id,paidAt:new Date()}})
    if (changed.count) await tx.user.update({where:{id:order.userId},data:{creditBalance:{increment:order.credits}}})
    return balance(order.userId,tx)
  })
}
export function installBilling(app) {
  app.get('/api/billing',async(req,res)=>{
    const [remaining,latestPack]=await Promise.all([
      balance(req.user.id),
      db.creditOrder.findFirst({where:{userId:req.user.id,paidAt:{not:null}},orderBy:[{paidAt:'desc'},{id:'desc'}],
        select:{pack:true,credits:true,paidAt:true}}),
    ])
    const {name,email}=req.user
    res.json({balance:remaining,unlimitedCredits:req.isAdmin,checkoutReady,checkoutMode:checkoutReady?checkoutMode:null,packs:creditPacks,account:{name,email},latestPack})
  })
  app.post('/api/billing/orders',async(req,res)=>{
    if (req.isAdmin) throw new AppError(409,'Your admin account already has unlimited credits.')
    if (!checkoutReady) throw new AppError(503,'Razorpay checkout is not configured.')
    const idOfPack=packId.parse(req.body?.pack)
    const pack=creditPacks.find(candidate=>candidate.id===idOfPack)
    const id=randomUUID()
    const order=await razorpay('orders',{amount:pack.amount,currency:'INR',receipt:id})
    if (!order.id?.startsWith('order_') || order.amount!==pack.amount || order.currency!=='INR') throw new AppError(502,'Razorpay returned an invalid order.')
    await db.creditOrder.create({data:{id,userId:req.user.id,providerOrderId:order.id,pack:pack.id,amount:pack.amount,credits:pack.credits,mode:key.startsWith('rzp_live_')?'live':'test'}})
    res.status(201).json({key,orderId:order.id,amount:pack.amount,currency:'INR',description:pack.credits+' CaptainHub credits'})
  })
  app.post('/api/billing/verify',async(req,res)=>{
    if (!checkoutReady) throw new AppError(503,'Razorpay checkout is not configured.')
    const input=verifyInput.parse(req.body)
    const order=await db.creditOrder.findFirst({where:{providerOrderId:input.orderId,userId:req.user.id}})
    if (!order || !signed(secret,order.providerOrderId+'|'+input.paymentId,input.signature)) throw new AppError(400,'Payment verification failed.')
    const payment=await razorpay('payments/'+input.paymentId)
    res.json({balance:await creditPayment(order,payment)})
  })
}
export async function razorpayWebhook(req,res) {
  if (!webhookSecret || !Buffer.isBuffer(req.body) || !signed(webhookSecret,req.body,req.get('x-razorpay-signature'))) throw new AppError(400,'Invalid webhook signature.')
  let event
  try {event=JSON.parse(req.body)} catch {throw new AppError(400,'Invalid webhook payload.')}
  if (event.event==='payment.captured') {
    const payment=event.payload?.payment?.entity
    if (payment?.id && payment.order_id) {
      const order=await db.creditOrder.findUnique({where:{providerOrderId:payment.order_id}})
      if (!order) throw new AppError(503,'Order is not available yet.')
      await creditPayment(order,payment)
    }
  }
  res.sendStatus(204)
}
