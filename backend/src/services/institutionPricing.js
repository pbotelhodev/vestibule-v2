const PRICING_FIELDS=Object.freeze(["pricingMode","fixedAnnualCents","discountBasisPoints","discountCents"]);
const PRICING_SELECT=Object.freeze(Object.fromEntries(PRICING_FIELDS.map(k=>[k,true])));
const MAX_CENTS=2147483647;
const fail=message=>Object.assign(new Error(message),{status:400,statusCode:400});
const pricingShape=profile=>({pricingMode:profile?.pricingMode??"PER_STUDENT",fixedAnnualCents:profile?.fixedAnnualCents??null,discountBasisPoints:profile?.discountBasisPoints??null,discountCents:profile?.discountCents??null});
const roundDiv=(value,divisor)=>(value+divisor/2n)/divisor;
const safeNumber=value=>{if(value<0n||value>BigInt(Number.MAX_SAFE_INTEGER))throw new Error("Valor de cobrança fora da faixa permitida.");return Number(value);};
const valid=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const nullable=(v,min,max,label)=>{if(v===null)return null;if(!valid(v,min,max))throw fail("Confira "+label+".");return v;};
function normalizePricingPatch(input){
 const data={};
 for(const key of PRICING_FIELDS)if(Object.hasOwn(input,key)){
  const v=input[key];
  if(key==="pricingMode"){if(!["PER_STUDENT","FIXED_ANNUAL"].includes(v))throw fail("Escolha uma modalidade de preço válida.");data[key]=v;}
  else data[key]=nullable(v,0,key==="discountBasisPoints"?10000:MAX_CENTS,key==="discountBasisPoints"?"o desconto percentual":"o valor em centavos");
 }
 return data;
}
function grossFor(profile,count){
 const p=pricingShape(profile);
 if(p.pricingMode==="FIXED_ANNUAL")return valid(p.fixedAnnualCents,0,MAX_CENTS)?BigInt(p.fixedAnnualCents):null;
 if(!valid(profile?.pricePerStudentCents,0,100000000)||!Number.isSafeInteger(count)||count<0)return null;
 return BigInt(profile.pricePerStudentCents)*BigInt(count)*(profile.billingCycle==="annual"?12n:1n);
}
function validatePricing(profile,{requirePrice=false}={}){
 const p=pricingShape(profile);
 if(!["PER_STUDENT","FIXED_ANNUAL"].includes(p.pricingMode))throw fail("Modalidade de preço inválida.");
 if(p.discountBasisPoints!==null&&!valid(p.discountBasisPoints,0,10000)||p.discountCents!==null&&!valid(p.discountCents,0,MAX_CENTS)||p.discountBasisPoints!==null&&p.discountCents!==null)throw fail("Informe apenas um desconto válido: percentual ou valor em reais.");
 if(p.pricingMode==="FIXED_ANNUAL"){ if(p.discountBasisPoints!==null||p.discountCents!==null)throw fail("O total anual fixo é o preço final; descontos se aplicam apenas ao valor por aluno.");
  if(profile.billingCycle!=="annual"||!valid(p.fixedAnnualCents,0,MAX_CENTS)||profile.pricePerStudentCents!=null)throw fail("O total anual fixo exige modalidade anual, valor total válido e nenhum valor por aluno.");
 }else{
  if(p.fixedAnnualCents!==null)throw fail("Retire o valor fixo ao selecionar preço por aluno.");
  if(profile.pricePerStudentCents!=null&&!valid(profile.pricePerStudentCents,0,100000000))throw fail("Informe um valor por aluno válido em centavos.");
  if((requirePrice||p.discountBasisPoints!==null||p.discountCents!==null)&&profile.pricePerStudentCents==null)throw fail("Informe o valor por aluno antes de configurar o contrato ou um desconto.");
 }
 if((p.discountCents!==null||p.discountBasisPoints!==null)&&!["monthly","annual"].includes(profile.billingCycle))throw fail("Informe a modalidade do contrato para configurar o desconto.");
 const gross=grossFor(profile,Number.isSafeInteger(profile.seatLimit)&&profile.seatLimit>=1?profile.seatLimit:null);
 if(p.discountCents!==null&&gross===null)throw fail("Informe a previsão de alunos para calcular o desconto em reais."); if(p.discountCents!==null&&gross!==null&&BigInt(p.discountCents)>gross)throw fail("O desconto em reais não pode superar o valor bruto previsto do contrato.");
 return p;
}
function computePricing(profile,count){
 const p=pricingShape(profile),gross=grossFor(profile,count),annual=profile?.billingCycle==="annual";
 if(gross===null)return {...p,grossCycleCents:null,cycleDiscountCents:null,netCycleCents:null,grossMonthlyCents:null,grossAnnualCents:null,estimateMonthlyCents:null,estimateAnnualCents:null};
 let discount=p.pricingMode==="FIXED_ANNUAL"?0n:p.discountBasisPoints!==null?roundDiv(gross*BigInt(p.discountBasisPoints),10000n):BigInt(p.discountCents??0);
 // A fixed currency discount cannot generate negative invoices when enrollment falls.
 if(discount>gross)discount=gross;
 const net=gross-discount;
 return {...p,grossCycleCents:safeNumber(gross),cycleDiscountCents:safeNumber(discount),netCycleCents:safeNumber(net),grossMonthlyCents:safeNumber(annual?roundDiv(gross,12n):gross),grossAnnualCents:safeNumber(annual?gross:gross*12n),estimateMonthlyCents:safeNumber(annual?roundDiv(net,12n):net),estimateAnnualCents:safeNumber(annual?net:net*12n)};
}
module.exports={PRICING_FIELDS,PRICING_SELECT,pricingShape,normalizePricingPatch,validatePricing,computePricing};