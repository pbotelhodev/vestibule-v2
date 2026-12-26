const MODULE_PRICES = Object.freeze({simulados:0,provas:0,relatorios:200,questoes:200,redacao:200,redacao_ia:400});
const BASE_PRICE = 700;
const SECOND_EVALUATION_PRICE = 300;
const ANNUAL_DISCOUNT = 10;
const invalid = message => Object.assign(new Error(message),{status:400});

function cleanText(value, field, max=120) {
  if (typeof value !== "string") throw invalid("Informe " + field + ".");
  const result = value.trim().replace(/\s+/g," ");
  if (result.length < 2 || result.length > max || /[<>\u0000-\u001F\u007F]/.test(result)) throw invalid("Confira " + field + ".");
  return result;
}

function optionalText(value, field, max=120) {
  return value == null || (typeof value === "string" && !value.trim()) ? "" : cleanText(value,field,max);
}

function cleanCnpj(value) {
  if (value == null || (typeof value === "string" && !value.trim())) return null;
  if (typeof value !== "string" || !/^[\d.\/-\s]+$/.test(value)) throw invalid("Informe um CNPJ válido de 14 dígitos.");
  const digits = value.replace(/\D/g,"");
  if (digits.length !== 14) throw invalid("Informe um CNPJ válido de 14 dígitos.");
  return digits;
}

function cleanWhatsapp(value) {
  if (typeof value !== "string" || !/^\+?[\d().\-\s]+$/.test(value.trim())) throw invalid("Informe um WhatsApp brasileiro com DDD.");
  let digits = value.replace(/\D/g,"");
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) digits=digits.slice(2);
  else if (value.trim().startsWith("+")) throw invalid("Informe um WhatsApp brasileiro com DDD.");
  if (!/^[1-9]\d[2-9]\d{7,8}$/.test(digits)) throw invalid("Informe um WhatsApp brasileiro com DDD.");
  return "+55" + digits;
}

function normalizeLead(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("Confira os dados da solicitação.");
  const institutionName = cleanText(body.institutionName,"o nome da instituição",180);
  const cnpj = cleanCnpj(body.cnpj);
  const address=body.address===undefined?null:require("./ProfileAddressService").normalizeAddress(body.address);
  const city=address?.city?[address.city,address.state].filter(Boolean).join(" / "):optionalText(body.city,"a cidade");
  const count = body.studentCount;
  const studentCount = typeof count === "string" && /^\d+$/.test(count.trim()) ? Number(count.trim()) : count;
  if (!Number.isInteger(studentCount) || studentCount < 20 || studentCount > 100000) throw invalid("Informe uma quantidade inteira de alunos entre 20 e 100.000.");
  const representativeName = cleanText(body.representativeName,"o nome do responsável");
  const role = optionalText(body.role,"o cargo");
  if(Object.hasOwn(body,"address")&&!["Diretor(a)","Supervisor(a)","Coordenador(a)","Professor(a)","Secretaria","Outro"].includes(role))throw invalid("Selecione um cargo válido.");
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email) || /[\x00-\x1f\x7f]/.test(email)) throw invalid("Informe um e-mail válido.");
  const institutionEmail = typeof body.institutionEmail === "string" ? body.institutionEmail.trim().toLowerCase() : "";
  if(institutionEmail.length>254||! /^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(institutionEmail)||/[\x00-\x1f\x7f]/.test(institutionEmail))throw invalid("Informe um e-mail institucional válido.");
  const nonDirector=["Supervisor(a)","Coordenador(a)","Professor(a)","Secretaria","Outro"].includes(role);
  if(nonDirector&&institutionEmail===email)throw invalid("Informe um e-mail institucional diferente do e-mail do representante.");
  const whatsapp = cleanWhatsapp(body.whatsapp);
  if (!Array.isArray(body.moduleIds) || body.moduleIds.length > Object.keys(MODULE_PRICES).length || body.moduleIds.some(id => typeof id !== "string" || !Object.hasOwn(MODULE_PRICES,id))) throw invalid("Selecione módulos válidos.");
  const unique = new Set(body.moduleIds);
  if (unique.size !== body.moduleIds.length) throw invalid("Não repita módulos na seleção.");
  if(unique.has("redacao")&&unique.has("redacao_ia"))throw invalid("Escolha uma modalidade de redação.");
  const moduleIds = Object.keys(MODULE_PRICES).filter(id=>unique.has(id));
  if(!unique.has("simulados")&&!unique.has("provas"))throw invalid("Selecione pelo menos uma modalidade de avaliação.");
  const billingCycle = body.billingCycle;
  if (!["monthly","annual"].includes(billingCycle)) throw invalid("Escolha a modalidade mensal ou anual.");
  const modulePricePerStudentCents = moduleIds.reduce((sum,id)=>sum+MODULE_PRICES[id],0)+(unique.has("simulados")&&unique.has("provas")?SECOND_EVALUATION_PRICE:0);
  const pricePerStudentCents = BASE_PRICE+modulePricePerStudentCents;
  const monthlyTotalCents=pricePerStudentCents*studentCount;
  const annualDiscountPercent=billingCycle==="annual"?ANNUAL_DISCOUNT:0;
  const totalCents=billingCycle==="annual"?Math.round(monthlyTotalCents*12*(100-ANNUAL_DISCOUNT)/100):monthlyTotalCents;
  return {institutionName,institutionEmail,cnpj,city,...(address?{address}:{}),studentCount,representativeName,role,email,whatsapp,moduleIds,billingCycle,
    basePerStudentCents:BASE_PRICE,modulePricePerStudentCents,pricePerStudentCents,monthlyTotalCents,annualDiscountPercent,totalCents};
}

async function createLead(db, body) {
  const data = normalizeLead(body);
  const result = await db.enterpriseLead.create({data,select:{id:true}});
  return {
    receiptId:result.id,
    contact:{representativeName:data.representativeName,email:data.email,institutionEmail:data.institutionEmail,whatsapp:data.whatsapp},
    pricing:{billingCycle:data.billingCycle,studentCount:data.studentCount,moduleIds:data.moduleIds,
      basePerStudent:data.basePerStudentCents/100,modulePricePerStudent:data.modulePricePerStudentCents/100,
      pricePerStudent:data.pricePerStudentCents/100,monthlyTotal:data.monthlyTotalCents/100,
      annualDiscountPercent:data.annualDiscountPercent,total:data.totalCents/100},
  };
}

module.exports = { normalizeLead, createLead };