const {effectivePlan,planUpgradeCreditCents}=require("./subscriptionPeriod");
const DAY=86400000;
const timestamp=value=>value==null?NaN:+new Date(value);
const addMonths=(start,n)=>{const d=new Date(start),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return +d;};

// The Student snapshot stores the most recent payment, not the total paid for
// stacked renewals. Follow verified payment snapshots back through the still
// unused terms and credit each purchase only for its own coverage interval.
async function resolveUpgradeCredit(db,student,now=new Date()){
 if(effectivePlan(student,now)!=="pro")return null;
 const time=timestamp(now);
 const singleCredit=planUpgradeCreditCents(student,now);
 if(singleCredit===null){
  const manual=student.planStartedAt==null&&student.planExpiresAt==null&&student.planPaidCents==null;
  if(!manual)return null;
  const paid=await db.billingInvoice.count({where:{accountId:student.id,status:"CONFIRMED",OR:[{billing:null},{billing:{not:"one_time"}}]}});
  return paid===0?0:null;
 }
 let term=student,total=0;
 const seen=new Set();
 for(let i=0;i<120;i++){
  const paidAt=timestamp(term.planStartedAt),end=timestamp(term.planExpiresAt),amount=term.planPaidCents;
  if(!Number.isSafeInteger(amount)||amount<0||!Number.isFinite(paidAt)||!Number.isFinite(end)||paidAt>time||end<=paidAt)return null;
  if(end<=time)return total;
  const key=paidAt+":"+end+":"+amount;
  if(seen.has(key))return null;
  seen.add(key);
  const where={termStart:new Date(paidAt),termEnd:new Date(end),amountCents:amount,order:{accountId:student.id,plan:"PRO"}};
  const select={status:true,previousTerm:true,order:{select:{status:true,billing:true}}};
  const rows=db.asaasPayment?.findMany?await db.asaasPayment.findMany({where,select,take:2}):null;
  const row=rows?rows[0]:await db.asaasPayment?.findFirst({where,select});
  if(rows?.length>1)return null;
  if(!row){
   // Preserve the legacy single-term calculation only when no renewal is
   // being reconstructed; never invent a missing earlier paid period.
   if(i!==0||end-paidAt>370*DAY)return null;
   return singleCredit;
  }
  if(row.status!=="CONFIRMED"||row.order?.status!=="CONFIRMED")return null;
  const previous=row.previousTerm,previousEnd=timestamp(previous?.planExpiresAt);
  const stacked=previous?.planActive==="PRO"&&previousEnd>paidAt;
  const start=stacked?previousEnd:paidAt;
  const months=row.order.billing==="annual"?12:row.order.billing==="monthly"?1:0;
  // The invoice timestamp and entitlement start can differ by a few ms.
  if(!months||Math.abs(addMonths(start,months)-end)>60000||end<=start)return null;
  total+=Math.max(0,Math.min(amount,Math.round(amount*(end-Math.max(start,time))/(end-start))));
  if(!Number.isSafeInteger(total))return null;
  if(!stacked||previousEnd<=time)return total;
  if(timestamp(previous.planStartedAt)>=paidAt)return null;
  term=previous;
 }
 return null; // Incomplete or cyclic history is never charged automatically.
}
module.exports={resolveUpgradeCredit};
