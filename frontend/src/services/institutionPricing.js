const fields=["pricePerStudentCents","fixedAnnualCents","discountBasisPoints","discountCents"];
const maxAmount=100000000,maxFixed=2147483647;
const format=value=>Number.isSafeInteger(value)?(value/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
export function parsePriceText(value,max=maxAmount){
 const raw=String(value??"").trim().replace(/^R\$\s*/i,"");
 if(!raw)return null;
 const normalized=/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw)?raw.replace(/\./g,"").replace(",","."):raw.replace(",",".");
 if(!/^\d+(?:\.\d{1,2})?$/.test(normalized))return NaN;
 const [whole,decimal=""]=normalized.split("."),n=BigInt(whole)*100n+BigInt(decimal.padEnd(2,"0"));
 return n<=BigInt(max)?Number(n):NaN;
}
export function pricingForm(profile={}){
 return {pricingMode:profile.pricingMode==="FIXED_ANNUAL"?"FIXED_ANNUAL":"PER_STUDENT",unit:format(profile.pricePerStudentCents),fixed:format(profile.fixedAnnualCents),discountMode:profile.pricingMode==="FIXED_ANNUAL"?"NONE":Number.isInteger(profile.discountBasisPoints)?"PERCENT":Number.isInteger(profile.discountCents)?"MONEY":"NONE",percent:format(profile.discountBasisPoints),discount:format(profile.discountCents)};
}
export function pricingPayload(form,billingCycle,{required=false,seatLimit=null}={}){
 const pricingMode=billingCycle==="annual"&&form.pricingMode==="FIXED_ANNUAL"?"FIXED_ANNUAL":"PER_STUDENT";
 const amount=parsePriceText(pricingMode==="FIXED_ANNUAL"?form.fixed:form.unit,pricingMode==="FIXED_ANNUAL"?maxFixed:maxAmount);
 const discountBasisPoints=pricingMode==="PER_STUDENT"&&form.discountMode==="PERCENT"?parsePriceText(form.percent,10000):null;
 const discountCents=pricingMode==="PER_STUDENT"&&form.discountMode==="MONEY"?parsePriceText(form.discount,maxFixed):null;
 if(amount!==null&&!Number.isSafeInteger(amount)||required&&amount===null||pricingMode==="FIXED_ANNUAL"&&amount===null)
  return {error:"Informe um valor bruto válido."};
 if(pricingMode==="PER_STUDENT"&&(form.discountMode==="PERCENT"&&(!Number.isInteger(discountBasisPoints)||discountBasisPoints<=0)||
 form.discountMode==="MONEY"&&(!Number.isInteger(discountCents)||discountCents<=0)))
  return {error:"Informe um desconto positivo válido (percentual até 100%)."};
 if((discountBasisPoints!==null||discountCents!==null)&&(amount===null||!["annual","monthly"].includes(billingCycle)))return {error:"Defina a modalidade e o valor bruto antes do desconto."};
 if(pricingMode==="PER_STUDENT"&&discountCents!==null&&(!Number.isInteger(seatLimit)||seatLimit<1||discountCents>amount*(billingCycle==="annual"?12:1)*seatLimit))return {error:"Informe uma previsão de alunos e um desconto que não ultrapasse o valor bruto do ciclo."};
 return {payload:{pricingMode,pricePerStudentCents:pricingMode==="PER_STUDENT"?amount:null,fixedAnnualCents:pricingMode==="FIXED_ANNUAL"?amount:null,discountBasisPoints,discountCents}};
}
export function pricingEstimate(terms={},seats=terms.seatLimit){
 const months=terms.billingCycle==="annual"?12:terms.billingCycle==="monthly"?1:null;
 const fixed=terms.pricingMode==="FIXED_ANNUAL";
 if(!months||fixed&&months!==12||fields.some(key=>terms[key]!=null&&(!Number.isSafeInteger(terms[key])||terms[key]<0)))return null;
 if(terms.discountBasisPoints!=null&&terms.discountCents!=null||terms.discountBasisPoints>10000)return null;
 const unit=terms.pricePerStudentCents,amount=fixed?terms.fixedAnnualCents:unit;
 if(!Number.isSafeInteger(amount)||amount<0)return null;
 const count=Number.isInteger(seats)&&seats>=0&&seats<=100000?seats:null;
 const unitCycle=fixed?null:unit*months;
 const gross=fixed?amount:count===null?null:unitCycle*count;
 if(gross===null)return {fixed,months,count,unitCycle,gross:null,discount:null,net:null};
 if(!Number.isSafeInteger(gross))return null;
 const discount=fixed?0:terms.discountBasisPoints!=null?Number((BigInt(gross)*BigInt(terms.discountBasisPoints)+5000n)/10000n):Math.min(gross,terms.discountCents??0);
 return {fixed,months,count,unitCycle,gross,discount,net:gross-discount};
}
export function pricingDescription(profile={}){
 return profile.pricingMode==="FIXED_ANNUAL"?"Total anual fixo da instituição":"Por aluno";
}
export function discountDescription(profile={}){
 if(profile.pricingMode==="FIXED_ANNUAL")return "Não aplicável";
 if(Number.isInteger(profile.discountBasisPoints))return (profile.discountBasisPoints/100).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";
 if(Number.isInteger(profile.discountCents))return (profile.discountCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+" por ciclo";
 return "Sem desconto";
}
