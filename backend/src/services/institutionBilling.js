const {activeInstitutionContract}=require("./institutionContract");
// A student counts once, only while their own account and approved link are active.
// The proposal quantity (legacy seatLimit field) is informational, not a cap or a minimum charge.
function billableStudentWhere(institution){
 if(!institution?.id||!institution.institutionCode)return {id:{in:[]}};
 return {role:"STUDENT",accountScope:"SCHOOL:"+institution.id,status:"ACTIVE",deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:{equals:institution.institutionCode,mode:"insensitive"},membershipApplications:{some:{institutionId:institution.id,status:"APPROVED"}}};
}
function billingProjection(profile,billableStudents,now=new Date(),institutionActive=true){
 if(!Number.isSafeInteger(billableStudents)||billableStudents<0)throw new Error("Contagem de alunos inválida.");
 const forecastStudents=Number.isSafeInteger(profile?.seatLimit)&&profile.seatLimit>=1?profile.seatLimit:null;
 const rate=Number.isSafeInteger(profile?.pricePerStudentCents)&&profile.pricePerStudentCents>=0?profile.pricePerStudentCents:null;
 const active=institutionActive&&activeInstitutionContract(profile,now),estimateMonthlyCents=rate===null?null:billableStudents*rate;
 if(estimateMonthlyCents!==null&&!Number.isSafeInteger(estimateMonthlyCents))throw new Error("Valor de cobrança fora da faixa permitida.");
 const estimateAnnualCents=estimateMonthlyCents===null?null:estimateMonthlyCents*12;
 if(estimateAnnualCents!==null&&!Number.isSafeInteger(estimateAnnualCents))throw new Error("Valor de cobrança fora da faixa permitida.");
 const monthlyCents=active?estimateMonthlyCents:null,annualProjectionCents=active?estimateAnnualCents:null;
 return {forecastStudents,billableStudents,pricePerStudentCents:rate,estimateMonthlyCents,estimateAnnualCents,monthlyCents,annualProjectionCents,cycleProjectionCents:profile?.billingCycle==="annual"?annualProjectionCents:profile?.billingCycle==="monthly"?monthlyCents:null,contractActive:active,billingCycle:profile?.billingCycle??null,calculatedAt:new Date(now).toISOString()};
}
module.exports={billableStudentWhere,billingProjection};
