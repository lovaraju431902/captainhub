import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import path from 'node:path'
import {jobCredits} from '../shared/billing.mjs'
import {randomCaptionClips} from '../shared/caption-sounds.mjs'
import {makeCue} from '../shared/captions.mjs'

await mkdir('.studio',{recursive:true})
const root=path.resolve('.studio')
const temp=await mkdtemp(path.join(root,'billing-test-'))
Object.assign(process.env,{DATABASE_URL:'file:../.studio/'+path.basename(temp)+'/test.db',NODE_ENV:'development',
  BETTER_AUTH_SECRET:'fixture-secret-for-billing-test-only',BETTER_AUTH_URL:'http://127.0.0.1:3000',STORAGE_DRIVER:'local',
  RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'fixture-key',RAZORPAY_WEBHOOK_SECRET:'fixture-webhook',
  GOOGLE_CLIENT_ID:'google-fixture.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'google-fixture-secret',ADMIN_EMAIL:'admin@example.test'})
const mac=(key,body)=>createHmac('sha256',key).update(body).digest('hex')
const realFetch=globalThis.fetch
const orderId='order_fixture'
let captured=false
globalThis.fetch=async (url,opts)=>{
  if (url==='https://api.razorpay.com/v1/orders') {
    const order=JSON.parse(opts.body)
    assert.equal(order.amount,14900)
    return Response.json({id:orderId,amount:14900,currency:'INR'})
  }
  if (url==='https://api.razorpay.com/v1/payments/pay_fixture123') {
    return Response.json({id:'pay_fixture123',order_id:orderId,amount:14900,currency:'INR',status:captured?'captured':'authorized'})
  }
  throw Error('Unexpected outbound request')
}
let db
try {
  execFileSync(process.execPath,['server/migrate.mjs'],{stdio:'inherit'})
  const database=await import('../server/db.mjs')
  db=database.db
  const {installBilling,razorpayWebhook,debitCredits,refundJobCredits}=await import('../server/billing.mjs')
  assert.equal(database.googleReady,true)
  const authCall=(route,body)=>database.auth.handler(new Request('http://127.0.0.1:3000/api/auth/'+route,{
    method:'POST',headers:{'Content-Type':'application/json',Origin:'http://127.0.0.1:3000'},body:JSON.stringify(body)}))
  const password=await authCall('sign-up/email',{email:'blocked@example.test',password:'strong-example-password',name:'Blocked'})
  assert.ok(!password.ok)
  const google=await authCall('sign-in/social',{provider:'google',callbackURL:'/billing',disableRedirect:true})
  assert.equal(new URL((await google.json()).url).hostname,'accounts.google.com')
  const user=await db.user.create({data:{id:'owner',name:'Owner',email:'owner@example.test'}})
  assert.equal(user.creditBalance,10)
  await db.user.create({data:{id:'other',name:'Other',email:'other@example.test'}})
  assert.equal(jobCredits('export',61000,{resolution:'1440p'}),10)
  assert.equal(jobCredits('transcribe',60000,{target:'Telugu'}),3)
  await assert.rejects(()=>db.$transaction(tx=>debitCredits(tx,{user},11)),error=>error.status===402)
  const project=await db.project.create({data:{title:'Fixture',document:{},userId:user.id}})
  const job=await db.$transaction(async tx=>{
    await debitCredits(tx,{user},3)
    return tx.job.create({data:{type:'export',state:'failed',creditCost:3,projectId:project.id,input:{}}})
  })
  await db.$transaction(tx=>refundJobCredits(tx,job.id))
  await db.$transaction(tx=>refundJobCredits(tx,job.id))
  assert.equal((await db.user.findUnique({where:{id:user.id}})).creditBalance,10)
  const routes=new Map()
  installBilling({get:(route,handler)=>routes.set(route,handler),post:(route,handler)=>routes.set(route,handler)})
  const invoke=async(route,body,id=user.id)=>{
    let response
    await routes.get(route)({body,user:id===user.id?user:{id}},{status(){return this},json(value){response=value}})
    return response
  }
  await invoke('/api/billing/orders',{pack:'starter'})
  const input={orderId,paymentId:'pay_fixture123',signature:mac('fixture-key',orderId+'|pay_fixture123')}
  await assert.rejects(()=>invoke('/api/billing/verify',input,'other'),error=>error.status===400)
  await assert.rejects(()=>invoke('/api/billing/verify',input),error=>error.status===409)
  captured=true
  assert.deepEqual(await invoke('/api/billing/verify',input),{balance:50})
  const {installAdmin}=await import('../server/admin.mjs')
  const {hasAdminAccess}=await import('../server/admin-access.mjs')
  const endpoints=new Map()
  const router={
    use:(route,handler)=>endpoints.set(route,handler),
    get:(route,handler)=>endpoints.set(route,handler),
    post:(route,handler)=>endpoints.set(route,handler),
    patch:(route,handler)=>endpoints.set(route,handler),
    delete:(route,handler)=>endpoints.set(route,handler),
  }
  installAdmin(router)
  const guard=endpoints.get('/api/admin')
  await assert.rejects(()=>guard({user},{},()=>{}),error=>error.status===403)
  const admin=await db.user.create({data:{id:'admin',name:'Admin',email:'admin@example.test',emailVerified:true}})
  await assert.rejects(()=>guard({user:admin},{},()=>{}),error=>error.status===403)
  await db.account.create({data:{id:'google-admin',userId:admin.id,accountId:'google-id',providerId:'google'}})
  const adminRequest={user:admin,authSession:{createdAt:new Date(Date.now()+1000)}}
  adminRequest.isAdmin=await hasAdminAccess(admin,adminRequest.authSession)
  let granted=false
  await guard(adminRequest,{},()=>{granted=true})
  assert.equal(granted,true)
  await db.creditOrder.create({data:{id:'live',userId:user.id,providerOrderId:'order_live',paymentId:'pay_live',pack:'starter',amount:14900,credits:40,mode:'live',paidAt:new Date()}})
  let analytics
  await endpoints.get('/api/admin/overview')(adminRequest,{json(value){analytics=value}})
  assert.equal(analytics.gross,14900)
  assert.equal(analytics.topups,1)
  await assert.rejects(()=>endpoints.get('/api/admin/users/:id')({...adminRequest,params:{id:user.id}},{}),error=>error.status===409)
  const autogenerated=randomCaptionClips([makeCue('Some words',0,900)],1000)
  assert.equal(autogenerated.length,1)
  assert.equal(autogenerated[0].automatic,true)
  const dashboard=await invoke('/api/billing')
  assert.equal(dashboard.balance,50)
  assert.equal(dashboard.checkoutMode,'test')
  assert.equal(dashboard.account.email,'owner@example.test')
  assert.equal(dashboard.latestPack.pack,'starter')
  assert.equal(dashboard.latestPack.credits,40)
  const raw=Buffer.from(JSON.stringify({event:'payment.captured',payload:{payment:{entity:{id:'pay_fixture123',order_id:orderId,amount:14900,currency:'INR',status:'captured'}}}}))
  await assert.rejects(()=>razorpayWebhook({body:raw,get:()=> 'a'.repeat(64)},{}),error=>error.status===400)
  const webhook=()=>razorpayWebhook({body:raw,get:()=>mac('fixture-webhook',raw)},{sendStatus(value){assert.equal(value,204)}})
  await webhook()
  await webhook()
  assert.deepEqual(await invoke('/api/billing/verify',input),{balance:50})
  console.log('Verified OAuth redirect, disabled email signup, credit reservations/refunds, captured payments, ownership, and webhook idempotency.')
} finally {
  globalThis.fetch=realFetch
  await db?.$disconnect()
  if (path.dirname(temp)===root) await rm(temp,{recursive:true,force:true})
}
