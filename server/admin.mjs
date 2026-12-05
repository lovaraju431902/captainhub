import {z} from 'zod'
import {db,postgres} from './db.mjs'
import {AppError} from './media.mjs'
import {refundJobCredits} from './billing.mjs'
import {remove} from './storage.mjs'

const adminEmail='lovarajuk431902@gmail.com'
const userFields={id:true,name:true,email:true,creditBalance:true,createdAt:true,
  _count:{select:{projects:true,creditOrders:{where:{paidAt:{not:null},mode:'live'}}}},
  creditOrders:{where:{paidAt:{not:null}},orderBy:{paidAt:'desc'},take:1,select:{pack:true,amount:true,paidAt:true,mode:true}}}
const active=['queued','running']
const lockUser=async(tx,id)=>{
  if(postgres)await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`
}
export function installAdmin(app) {
  app.use('/api/admin',async(req,res,next)=>{
    if(req.user.email?.toLowerCase()!==adminEmail||!req.user.emailVerified)throw new AppError(403,'Admin access requires the verified administrator Google account.')
    const linked=await db.account.findFirst({where:{userId:req.user.id,providerId:'google'},select:{createdAt:true}})
    if(!linked||!req.authSession?.createdAt||new Date(req.authSession.createdAt)<linked.createdAt)throw new AppError(403,'Sign in with Google to access administration.')
    next()
  })
  app.get('/api/admin/overview',async(req,res)=>{
    const start=new Date()
    start.setUTCHours(0,0,0,0)
    start.setUTCDate(start.getUTCDate()-13)
    const paid={paidAt:{not:null},mode:'live'}
    const [users,projects,orders,customers,queued,running,recent]=await Promise.all([
      db.user.count(),db.project.count(),db.creditOrder.aggregate({where:paid,_sum:{amount:true},_count:true}),
      db.user.count({where:{creditOrders:{some:paid}}}),db.job.count({where:{type:'export',state:'queued'}}),
      db.job.count({where:{type:'export',state:'running'}}),
      db.creditOrder.findMany({where:{paidAt:{gte:start},mode:'live'},select:{amount:true,paidAt:true}}),
    ])
    const days=Array.from({length:14},(_,index)=>({day:new Date(start.getTime()+index*86400000).toISOString().slice(0,10),amount:0,topups:0}))
    const byDay=new Map(days.map(day=>[day.day,day]))
    for(const order of recent){
      const day=byDay.get(order.paidAt.toISOString().slice(0,10))
      if(day){day.amount+=order.amount;day.topups++}
    }
    res.json({admin:req.user.name,users,projects,gross:orders._sum.amount??0,topups:orders._count,customers,queued,running,days})
  })
  app.get('/api/admin/users',async(req,res)=>{
    const page=Math.max(0,Math.min(100000,parseInt(req.query.page,10)||0))
    const search=String(req.query.search??'').trim().slice(0,120)
    const where=search?{OR:[{name:{contains:search}},{email:{contains:search}}]}:{}
    const rows=await db.user.findMany({where,select:userFields,orderBy:[{createdAt:'desc'},{id:'asc'}],skip:page*25,take:26})
    res.json({rows:rows.slice(0,25),more:rows.length>25})
  })
  app.patch('/api/admin/users/:id',async(req,res)=>{
    const {name,creditAdjustment}=z.object({name:z.string().trim().min(1).max(100),creditAdjustment:z.number().int().min(-100000).max(100000)}).parse(req.body)
    const id=req.params.id
    const updated=await db.user.updateMany({where:{id,creditBalance:{gte:Math.max(0,-creditAdjustment)}},
      data:{name,creditBalance:{increment:creditAdjustment}}})
    if(!updated.count)throw new AppError(409,'The user is unavailable or has insufficient credits for the adjustment.')
    res.sendStatus(204)
  })
  app.delete('/api/admin/users/:id',async(req,res)=>{
    if(req.params.id===req.user.id)throw new AppError(409,'The active administrator cannot be deleted.')
    const keys=await db.$transaction(async tx=>{
      await lockUser(tx,req.params.id)
      const user=await tx.user.findUnique({where:{id:req.params.id},select:{id:true,creditOrders:{take:1,select:{id:true}},
        projects:{select:{mediaKey:true,jobs:{select:{state:true,result:true}}}}}})
      if(!user)throw new AppError(404,'User not found.')
      if(user.creditOrders.length)throw new AppError(409,'Accounts with payment records must be retained for reconciliation.')
      if(user.projects.some(project=>project.jobs.some(job=>active.includes(job.state))))throw new AppError(409,'Wait for the user’s active jobs to finish.')
      await tx.user.delete({where:{id:user.id}})
      return [...new Set(user.projects.flatMap(project=>[project.mediaKey,...project.jobs.map(job=>job.result?.key)]).filter(Boolean))]
    })
    const deletions=await Promise.allSettled(keys.map(key=>remove(key)))
    const pendingCleanup=deletions.filter(result=>result.status==='rejected').length
    if(pendingCleanup)console.error('Admin deletion could not remove objects:',keys.filter((_,index)=>deletions[index].status==='rejected'))
    res.json({pendingCleanup})
  })
  app.get('/api/admin/queue',async(req,res)=>{
    const rows=await db.job.findMany({where:{type:'export',state:{in:active}},take:100,orderBy:{createdAt:'asc'},
      select:{id:true,state:true,createdAt:true,input:true,result:true,project:{select:{title:true,user:{select:{email:true}}}}}})
    res.json(rows.map(job=>({id:job.id,state:job.state,createdAt:job.createdAt,resolution:job.input?.resolution||'1080p',
      progress:job.result?.progress?.percent??0,project:job.project.title,email:job.project.user.email})))
  })
  app.post('/api/admin/queue/:id/cancel',async(req,res)=>{
    await db.$transaction(async tx=>{
      const changed=await tx.job.updateMany({where:{id:req.params.id,type:'export',state:{in:active}},
        data:{state:'cancelled',leaseToken:null,leaseUntil:null,dispatchAfter:null,error:null}})
      if(!changed.count)throw new AppError(409,'This export has already finished or been cancelled.')
      await refundJobCredits(tx,req.params.id)
    })
    res.sendStatus(204)
  })
}
