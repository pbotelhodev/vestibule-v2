const manifest=require("../data/enem/manifest.json");
const years=manifest.years.map(x=>x.year);
const isEnemYear=y=>Number.isInteger(y)&&y>=2000&&y<=2026;
const data=new Map(years.map(y=>[y,require("../data/enem/"+y+".json")]));
const areaLabels={LC:"Linguagens",CH:"Ciências Humanas",CN:"Ciências da Natureza",MT:"Matemática"};
const err=message=>Object.assign(new Error(message),{statusCode:400});
const languageLabel=lang=>lang==="0"?"Inglês":lang==="1"?"Espanhol":null;
function findItem(ref){
 if(typeof ref!=="string"||!/^20\d{2}:\d{1,6}:\d{1,3}:(?:-|0|1)$/.test(ref))return null;
 const [year,code,position,lang]=ref.split(":");
 const proof=data.get(Number(year))?.[code];if(!proof)return null;
 const item=proof.items.find(r=>r[0]===Number(position)&&r[1]===(lang==="-"?"":lang));if(!item)return null;
 const [pos,language,id,correct,a,b,c]=item;
 return {ref,year:Number(year),code,position:pos,language:languageLabel(language),id,correct,a,b,c,area:proof.area,color:proof.color};
}
function proofOptions(year){
 const value=data.get(Number(year));if(!value)throw err("Edição ENEM sem parâmetros oficiais disponíveis.");
 return Object.entries(value).map(([code,p])=>({code,area:p.area,label:areaLabels[p.area]+" · "+p.color+" · cód. "+code,items:p.items.length})).sort((a,b)=>a.area.localeCompare(b.area)||a.label.localeCompare(b.label));
}
function proofItems(year,code){
 const p=data.get(Number(year))?.[code];if(!p)throw err("Caderno ENEM não encontrado.");
 return p.items.map(([pos,lang,id,correct,a,b,c])=>({ref:year+":"+code+":"+pos+":"+(lang||"-"),position:pos,language:languageLabel(lang),id,correct,a,b,c,area:p.area}));
}
function normalizeRef(ref,alternatives,label){
 if(ref==null||ref==="")return null;
 const item=findItem(ref);
 if(!item)throw err(label+": questão ENEM sem parâmetros oficiais válidos.");
 if(alternatives.length!==5||alternatives.find(a=>a.isCorrect)?.letter!==item.correct)throw err(label+": confira as cinco alternativas e o gabarito oficial ("+item.correct+").");
 return item.ref;
}
function validateTriExam(year,questions,requiredPlan){
 if(year!=null&&!isEnemYear(year))throw err("Edição ENEM sem parâmetros oficiais disponíveis.");
 if((questions??[]).some(q=>q.enemItemRef)){
  if(!["PRO","PREMIUM"].includes(requiredPlan))throw err("A TRI oficial está disponível somente em simulados Pro ou Premium.");
  if(questions.some(q=>q.alternatives?.length!==5))throw err("A TRI exige uma prova ENEM com cinco alternativas em todas as questões.");
 }
 const seen=new Set(),proofs=new Map(),positions=new Set(),languages=new Set();
 for(const q of questions??[]){
  if(!q.enemItemRef)continue;
  const item=findItem(q.enemItemRef);
  if(!item||item.year!==year)throw err("Vincule as questões à edição ENEM selecionada.");
  normalizeRef(q.enemItemRef,q.alternatives,"Questão oficial");
  const key=item.area+":"+item.id,pos=item.area+":"+item.position;
  if(seen.has(key)||positions.has(pos))throw err("Uma mesma questão ou posição oficial não pode ser vinculada duas vezes.");
  if(proofs.has(item.area)&&proofs.get(item.area)!==item.code)throw err("Use um único caderno oficial por área do conhecimento.");
  if(item.language){languages.add(item.language);if(languages.size>1)throw err("Escolha apenas um idioma estrangeiro para as questões de Linguagens.");}
  proofs.set(item.area,item.code);positions.add(pos);seen.add(key);
 }
}
// Three-parameter logistic EAP, normal N(0,1) reference prior.
// Integration on the original theta scale, transformed to the ENEM reference scale.
function eap(items){
 if(!items.length)return null;
 const grid=[];let max=-Infinity;
 for(let i=0;i<=240;i++){
  const theta=-6+i*.05;let log=-theta*theta/2;
  for(const {a,b,c,correct} of items){
   const prob=Math.max(1e-12,Math.min(1-1e-12,c+(1-c)/(1+Math.exp(-a*(theta-b)))));
   log+=correct?Math.log(prob):Math.log1p(-prob);
  }
  grid.push([theta,log]);if(log>max)max=log;
 }
 let z=0,sum=0,square=0;
 for(const [theta,log] of grid){const w=Math.exp(log-max);z+=w;sum+=w*theta;square+=w*theta*theta;}
 const mean=sum/z,sd=Math.sqrt(Math.max(0,square/z-mean*mean));
 return {score:Math.round(500+100*mean),sd:Math.round(100*sd)};
}
function estimateTri(year,answers,details=false){
 if(!years.includes(year))return null;
 const groups=new Map(),seen=new Set();
 for(const row of answers){
  const item=findItem(row.ref);if(!item||item.year!==year||row.correctLetter&&row.correctLetter!==item.correct)continue;
  const key=item.area+":"+item.id;
  if(seen.has(key))continue;seen.add(key);
  const correct=row.correct===true;
  if(!groups.has(item.area))groups.set(item.area,[]);
  groups.get(item.area).push({...item,correct});
 }
 const areas=Object.keys(areaLabels).flatMap(area=>{
  const items=groups.get(area)||[];
  if(items.length<10)return [];
  const estimate=eap(items),correct=items.filter(x=>x.correct).length;
  return [{area,label:areaLabels[area],score:estimate.score,questions:items.length,correct,partial:items.length<45,...(details?{
   uncertainty:estimate.sd,
   difficulty:[["Menor dificuldade",x=>x.b<-.5],["Dificuldade intermediária",x=>x.b>=-.5&&x.b<=.5],["Maior dificuldade",x=>x.b>.5]].map(([label,test])=>{const subset=items.filter(test);return {label,questions:subset.length,correct:subset.filter(x=>x.correct).length};})
  }:{})}];
 });
 return {year,areas,minimumItems:10,method:"INEP-3PL-EAP-v1"};
}
// The exam must be an officially linked, five-option, paid ENEM exam.
// Historical rows with missing metadata or a different count never yield TRI.
function canUseTriForSimulation(simulation){
 const qs=simulation?.questions;
 return years.includes(simulation?.enemYear)&&["PRO","PREMIUM"].includes(simulation?.requiredPlan)&&Array.isArray(qs)&&qs.some(q=>q.enemItemRef)&&qs.every(q=>(q.alternatives?.length??q._count?.alternatives)===5);
}
function fromAttempt(attempt,details=false){
 if(!details||!canUseTriForSimulation(attempt.simulation))return null;
 return estimateTri(attempt.simulation?.enemYear,(attempt.answers??[]).map(a=>({ref:a.question?.enemItemRef,correct:a.alternative?.isCorrect===true})),details);
}
function summarizeTri(attempts,details=false){
 if(!details)return [];
 const byArea=new Map();
 const limit=details?10:1;
 let evaluated=0;
 for(const attempt of attempts){
  if(!canUseTriForSimulation(attempt.simulation))continue;
  if(++evaluated>100||byArea.size===4&&[...byArea.values()].every(list=>list.length>=limit))break;
  const tri=fromAttempt(attempt,details);
  for(const area of tri?.areas??[]){
   if(!byArea.has(area.area))byArea.set(area.area,[]);
   const list=byArea.get(area.area);
   if(list.length<limit)list.push({...area,attemptId:attempt.id,finishedAt:attempt.finishedAt,year:tri.year});
  }
 }
 return [...byArea.values()].map(list=>({latest:list[0],...(details?{history:list.slice().reverse()}: {})}));
}
module.exports={years,isEnemYear,areaLabels,findItem,proofOptions,proofItems,normalizeRef,validateTriExam,canUseTriForSimulation,eap,estimateTri,fromAttempt,summarizeTri};
