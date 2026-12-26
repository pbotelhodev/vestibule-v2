const {effectivePlan,planUpgradeCreditCents}=require("./subscriptionPeriod");
// Distinguish a free/manual Pro grant from an incomplete paid-term record.
async function resolveUpgradeCredit(db,student,now=new Date()){
 if(effectivePlan(student,now)!=="pro")return null;
 const credit=planUpgradeCreditCents(student,now);
 if(credit!==null){
  // An early renewal extends the previous term but only records the latest
  // payment in Student.planPaidCents. Do not offer a partial credit calculated
  // from that snapshot when a prior paid period was stacked into this term.
  const latest=await db.asaasPayment?.findFirst({where:{status:"CONFIRMED",termStart:student.planStartedAt,termEnd:student.planExpiresAt,amountCents:student.planPaidCents,order:{accountId:student.id,plan:"PRO"}},select:{previousTerm:true}});
  const previous=latest?.previousTerm;
  if(previous?.planActive==="PRO"&&previous.planExpiresAt&&+new Date(previous.planExpiresAt)>+new Date(student.planStartedAt))return null;
  // Without a matching payment history, a term longer than an annual cycle
  // cannot establish the actual unused value automatically.
  if(+new Date(student.planExpiresAt)-+new Date(student.planStartedAt)>370*86400000)return null;
  return credit;
 }
 const manual=student.planStartedAt==null&&student.planExpiresAt==null&&student.planPaidCents==null;
 if(!manual)return null;
 const paid=await db.billingInvoice.count({where:{accountId:student.id,status:"CONFIRMED"}});
 return paid===0?0:null;
}
module.exports={resolveUpgradeCredit};