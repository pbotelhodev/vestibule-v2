const {hasStaffRole}=require("./staffRoles");
const {monthStart}=require("./StaffFinanceService");
const MINIMUM=5000;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const idOk=v=>typeof v==="string"&&v.length>0&&v.length<=240&&v===v.trim()&&!/[\p{Cc}\p{Cf}]/u.test(v);
const textOk=(v,n)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=n&&!/[\p{Cc}\p{Cf}]/u.test(v.trim());
function guard(staff,role){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,role))throw fail("Acesso não autorizado.",403);}
const selectPayout={id:true,cycle:true,status:true,grossCents:true,deductionCents:true,netCents:true,requestedAt:true,paidAt:true};
function period(now){const closedAt=monthStart(now),cycle=closedAt.toISOString().slice(0,7),next=new Date(Date.UTC(closedAt.getUTCFullYear(),closedAt.getUTCMonth()+1,1,3));return {closedAt,cycle,next};}
function scopes(sellerId,closedAt){const credits={sellerId,status:"CONFIRMED",settledAt:null,commissionCents:{gt:0}};return {credits,eligible:{...credits,createdAt:{lt:closedAt}},debts:{sellerId,status:"REFUNDED",settledAt:{not:null},recoveredAt:null,commissionCents:{gt:0}},refunds:{sellerId,status:"REFUNDED",commissionCents:{gt:0}}};}
const sum=async(db,where)=>(await db.couponRedemption.aggregate({where,_sum:{commissionCents:true}}))._sum.commissionCents??0;
function quantities(totalCredit,closedCredit,debt,current){const balanceCents=totalCredit-debt,eligibleCents=closedCredit-debt;return {balanceCents,closedCreditCents:closedCredit,currentMonthCents:totalCredit-closedCredit,deductionCents:debt,eligibleCents,minimumCents:MINIMUM,canRequest:eligibleCents>=MINIMUM&&current?.status!=="PAID",paidThisCycle:current?.status==="PAID"};}
async function quote(db,sellerId,now){
 const {closedAt,cycle,next}=period(now),s=scopes(sellerId,closedAt);
 const [total,closed,debt,current]=await Promise.all([sum(db,s.credits),sum(db,s.eligible),sum(db,s.debts),db.commissionPayout.findUnique({where:{sellerId_cycle:{sellerId,cycle}},select:selectPayout})]);
 return {...quantities(total,closed,debt,current),cycle,closedAt,next,request:current??null};
}
async function serial(db,fn){for(let i=0;i<4;i++){try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code==="P2002")throw fail("O repasse já foi alterado. Atualize a página.",409);if(e.code!=="P2034"||i===3)throw e;}}}
async function requireSeller(db,id,own=false){if(!idOk(id))throw fail("Divulgador inválido.");const seller=await db.staffAccess.findUnique({where:{studentId:id},select:{studentId:true,active:true,roles:true,role:true,removedAt:true,displayName:true,username:true,student:{select:{name:true,status:true}}}});if(!seller)throw fail("Divulgador não encontrado.",404);if(own&&(!seller.active||seller.removedAt||seller.student?.status!=="ACTIVE"||!hasStaffRole(seller,"AFFILIATE")))throw fail("Acesso não autorizado.",403);return seller;}
async function ownWallet(db,staff,now=new Date()){
 guard(staff,"AFFILIATE");
 return db.$transaction(async tx=>{
  await requireSeller(tx,staff.studentId,true);
  const s=scopes(staff.studentId,period(now).closedAt);
  const [wallet,history,refunds,unread]=await Promise.all([
    quote(tx,staff.studentId,now),
    tx.commissionPayout.findMany({where:{sellerId:staff.studentId},select:selectPayout,orderBy:{cycle:"desc"},take:24}),
    tx.couponRedemption.findMany({where:s.refunds,select:{id:true,plan:true,commissionCents:true,createdAt:true,refundRecordedAt:true,refundSeenAt:true,settledAt:true,recoveredAt:true},orderBy:[{refundRecordedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"}],take:30}),
    tx.couponRedemption.count({where:{...s.refunds,refundSeenAt:null}})
  ]);
  return {...wallet,history,refunds,unread,asOf:now};
 },{isolationLevel:"RepeatableRead"});
}
async function unreadRefunds(db,staff){guard(staff,"AFFILIATE");await requireSeller(db,staff.studentId,true);return {unread:await db.couponRedemption.count({where:{sellerId:staff.studentId,status:"REFUNDED",commissionCents:{gt:0},refundSeenAt:null}})};}
async function acknowledgeRefunds(db,staff,asOf,now=new Date()){
 guard(staff,"AFFILIATE");await requireSeller(db,staff.studentId,true);
 const t=new Date(asOf);if(typeof asOf!=="string"||!Number.isFinite(+t)||+t>+now)throw fail("Data inválida.");
 const result=await db.couponRedemption.updateMany({where:{sellerId:staff.studentId,status:"REFUNDED",refundSeenAt:null,commissionCents:{gt:0},OR:[{refundRecordedAt:null},{refundRecordedAt:{lte:t}}]},data:{refundSeenAt:now}});
 return {count:result.count};
}
async function requestPayout(db,staff,now=new Date()){
 guard(staff,"AFFILIATE");
 return serial(db,async tx=>{
  await requireSeller(tx,staff.studentId,true);
  const q=await quote(tx,staff.studentId,now);
  if(!q.canRequest)throw fail(q.paidThisCycle?"Já houve repasse neste mês.":"Saldo fechado insuficiente. O mínimo é R$ 50.",409);
  if(q.request?.status==="REQUESTED")return q.request;
  await tx.commissionPayout.updateMany({where:{sellerId:staff.studentId,status:"REQUESTED",cycle:{not:q.cycle}},data:{status:"CANCELED"}});
  const data={grossCents:q.closedCreditCents,deductionCents:q.deductionCents,netCents:q.eligibleCents,status:"REQUESTED",requestedAt:now};
  const row=await tx.commissionPayout.upsert({where:{sellerId_cycle:{sellerId:staff.studentId,cycle:q.cycle}},create:{sellerId:staff.studentId,cycle:q.cycle,...data},update:data,select:selectPayout});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"COMMISSION_PAYOUT_REQUESTED",targetType:"CommissionPayout",targetId:row.id,details:{cycle:q.cycle,netCents:q.eligibleCents}}});
  return row;
 });
}
async function adminWallets(db,staff,query={},now=new Date()){
 guard(staff,"ADMIN");
 const p=Number(query.page??1),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):25,search=typeof query.search==="string"?query.search.trim().slice(0,100):"";
 if(!Number.isSafeInteger(p)||p<1||p>100000)throw fail("Página inválida.");
 return db.$transaction(async tx=>{
  const where={couponRedemptions:{some:{commissionCents:{gt:0}}},...(search?{OR:[{username:{contains:search,mode:"insensitive"}},{displayName:{contains:search,mode:"insensitive"}},{student:{is:{name:{contains:search,mode:"insensitive"}}}}]}:{})};
  const [sellers,total]=await Promise.all([tx.staffAccess.findMany({where,select:{studentId:true,username:true,displayName:true,student:{select:{name:true}}},orderBy:{studentId:"asc"},skip:(p-1)*pageSize,take:pageSize}),tx.staffAccess.count({where})]);
  const items=await Promise.all(sellers.map(async s=>({sellerId:s.studentId,name:s.displayName||s.student.name,username:s.username,...await quote(tx,s.studentId,now),history:await tx.commissionPayout.findMany({where:{sellerId:s.studentId},select:{...selectPayout,settlementRef:true},orderBy:{cycle:"desc"},take:12})})));
  return {items,total,page:p,pageSize,cycle:period(now).cycle};
 },{isolationLevel:"RepeatableRead"});
}
async function settlePayout(db,staff,sellerId,input,now=new Date()){
 guard(staff,"ADMIN");
 if(input?.verified!==true||!textOk(input.reference,160)||!idOk(sellerId))throw fail("Confirme o repasse externo e informe a referência.");
 const ref=input.reference.trim();
 return serial(db,async tx=>{
  await requireSeller(tx,sellerId);
  const q=await quote(tx,sellerId,now),s=scopes(sellerId,q.closedAt);
  if(!q.canRequest)throw fail(q.paidThisCycle?"Já houve repasse neste mês.":"Saldo fechado insuficiente. O mínimo é R$ 50.",409);
  if(input.cycle!==q.cycle||input.grossCents!==q.closedCreditCents||input.deductionCents!==q.deductionCents||input.netCents!==q.eligibleCents)throw fail("O saldo mudou. Atualize a conferência antes de registrar.",409);
  const [credits,debts]=await Promise.all([tx.couponRedemption.findMany({where:s.eligible,select:{id:true,commissionCents:true}}),tx.couponRedemption.findMany({where:s.debts,select:{id:true,commissionCents:true}})]);
  // Full eligible balance is paid once, net of all unsettled debits. No partial payouts.
  const data={status:"PAID",grossCents:q.closedCreditCents,deductionCents:q.deductionCents,netCents:q.eligibleCents,paidAt:now,settlementRef:ref};
  const payout=await tx.commissionPayout.upsert({where:{sellerId_cycle:{sellerId,cycle:q.cycle}},create:{sellerId,cycle:q.cycle,...data},update:data,select:selectPayout});
  const paid=await tx.couponRedemption.updateMany({where:{...s.eligible,id:{in:credits.map(x=>x.id)}},data:{settledAt:now,settlementRef:ref}});
  if(paid.count!==credits.length)throw fail("O saldo mudou. Atualize a página.",409);
  const offset=await tx.couponRedemption.updateMany({where:{...s.debts,id:{in:debts.map(x=>x.id)}},data:{recoveredAt:now,recoveryRef:"COMPENSADO:"+payout.id}});
  if(offset.count!==debts.length)throw fail("Os estornos mudaram. Atualize a página.",409);
  await tx.commissionPayout.updateMany({where:{sellerId,status:"REQUESTED",cycle:{not:q.cycle}},data:{status:"CANCELED"}});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"COMMISSION_MONTHLY_PAYOUT",targetType:"CommissionPayout",targetId:payout.id,details:{sellerId,cycle:q.cycle,reference:ref,grossCents:q.closedCreditCents,deductionCents:q.deductionCents,netCents:q.eligibleCents,creditIds:credits.map(x=>x.id),offsetIds:debts.map(x=>x.id)}}});
  return payout;
 });
}
module.exports={MINIMUM,period,quantities,ownWallet,unreadRefunds,acknowledgeRefunds,requestPayout,adminWallets,settlePayout};
