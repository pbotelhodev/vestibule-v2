const {effectivePlan,planUpgradeCreditCents}=require("./subscriptionPeriod");
// Distinguish a free/manual Pro grant from an incomplete paid-term record.
async function resolveUpgradeCredit(db,student,now=new Date()){
 if(effectivePlan(student,now)!=="pro")return null;
 const credit=planUpgradeCreditCents(student,now);
 if(credit!==null)return credit;
 const manual=student.planStartedAt==null&&student.planExpiresAt==null&&student.planPaidCents==null;
 if(!manual)return null;
 const paid=await db.billingInvoice.count({where:{accountId:student.id,status:"CONFIRMED"}});
 return paid===0?0:null;
}
module.exports={resolveUpgradeCredit};