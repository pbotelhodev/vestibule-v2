const FREE_MONTHLY_LIMIT = 2;
const PLAN_RANK = { free: 0, pro: 1, premium: 2 };

const normalizePlan = (value) => {
  const plan = String(value ?? "free").toLowerCase();
  return Object.hasOwn(PLAN_RANK, plan) ? plan : "free";
};

const canRepeatSimulation = (plan) => normalizePlan(plan) === "premium";

const canAccessPlan = (plan, requiredPlan) =>
  PLAN_RANK[normalizePlan(plan)] >= PLAN_RANK[normalizePlan(requiredPlan)];

// A franquia vira à meia-noite de Brasília (UTC-03:00),
// independentemente do relógio/data enviados pelo navegador.
const monthWindow = (now = new Date()) => {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  return {
    start: new Date(Date.UTC(year, month, 1, 3)),
    end: new Date(Date.UTC(year, month + 1, 1, 3)),
  };
};

const creditWhere = studentId => ({status:"CONFIRMED",amountCents:500,consumedAttemptId:null,order:{accountId:studentId,billing:"one_time",plan:"FREE",status:"CONFIRMED"}});
// Each confirmed payment is a single durable credit, never a renewable counter.
async function consumePurchasedCredit(client,studentId,attemptId){
 const where=creditWhere(studentId);
 const credit=await client.asaasPayment.findFirst({where,orderBy:[{paidAt:"asc"},{id:"asc"}],select:{id:true}});
 if(!credit)return false;
 const updated=await client.asaasPayment.updateMany({where:{...where,id:credit.id},data:{consumedAttemptId:attemptId}});
 return updated.count===1;
}
const getQuota = async (client, access, now = new Date()) => {
  if (access.plan !== "free") {
    return { unlimited: true, limit: null, used: null, remaining: null, resetsAt: null };
  }
  const { start, end } = monthWindow(now);
  const used = await client.attempt.count({
    where: {
      studentId: access.studentId,
      deletedAt: null,
      planAtAttempt: "FREE",
      purchasedCredit: false,
      institutionId: null,
      registeredAt: { gte: start, lt: end },
    },
  });
  const purchasedCredits=await client.asaasPayment.count({where:creditWhere(access.studentId)});
  const monthlyRemaining=Math.max(0,FREE_MONTHLY_LIMIT-used);
  return { unlimited: false, limit: FREE_MONTHLY_LIMIT, used, monthlyRemaining, purchasedCredits, remaining:monthlyRemaining+purchasedCredits, resetsAt:end };
};

// A contracted assessment is independent of the student's monthly personal
// quota and may only be submitted once. An independently paid Premium plan
// can still repeat public simulations in its own scope.
function simulationAttemptAccess({plan,quota,count=0,simulation,entitlement}){
 const institutional=Boolean(entitlement?.institutionId);
 const privateSchoolExam=Boolean(simulation?.ownerInstitutionId);
 const planEligible=institutional||canAccessPlan(plan,simulation?.requiredPlan);
 const supportsRepeat=!institutional&&!privateSchoolExam&&canRepeatSimulation(plan);
 const blockedReason=!entitlement?.allowed?"NOT_AVAILABLE":
   count>0&&!supportsRepeat?"ALREADY_COMPLETED":
   !planEligible?"PLAN_REQUIRED":
   !institutional&&!quota.unlimited&&quota.remaining===0?"FREE_LIMIT":null;
 return {
   institutional,privateSchoolExam,
   consumesPersonalCredit:!institutional&&normalizePlan(plan)==="free",
   canStart:blockedReason===null,
   canRetry:supportsRepeat&&blockedReason===null,
   blockedReason,
 };
}
module.exports = { normalizePlan, canAccessPlan, canRepeatSimulation, monthWindow, getQuota, consumePurchasedCredit, simulationAttemptAccess };
