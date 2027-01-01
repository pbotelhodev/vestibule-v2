import { subjectLabels } from "./institutionTheme";
export const clean=v=>String(v??"").trim();
export const optional=v=>clean(v)||null;
export const uid=()=>globalThis.crypto?.randomUUID?.()??Date.now()+"-"+Math.random();
export const newAlternative=(index=0)=>({key:uid(),text:"",isCorrect:index===0,imageUrl:"",imageCaption:""});
export const newQuestion=subject=>({key:uid(),subject,topic:"",statement:"",statementAfterImage:"",imageUrl:"",imageAlt:"",imageCaption:"",alternatives:Array.from({length:5},(_,i)=>newAlternative(i))});
export const newReference=from=>({key:uid(),from,to:null,title:"",text:"",imageUrl:"",imageAlt:""});
export const allowedSubjects=member=>member.role==="TEACHER"?(member.subjects||[]).filter(s=>subjectLabels[s]):Object.keys(subjectLabels);
const localDate=value=>{if(!value)return "";const date=new Date(value);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
export function formOf(simulation,defaultSubject){
 if(!simulation)return {title:"",description:"",subject:defaultSubject,timePerQuestionsSecond:120,timingMode:"QUESTION",totalMinutes:60,questions:[],references:[],reviewStatus:"DRAFT",published:false,opensAt:"",closesAt:"",audienceClassIds:[],audienceMode:"ALL"};
 return {...simulation,opensAt:localDate(simulation.opensAt),closesAt:localDate(simulation.closesAt),audienceClassIds:[...new Set([...(simulation.audienceClasses||[]).map(c=>c.classId),...(simulation.audienceClassId?[simulation.audienceClassId]:[])])],audienceMode:simulation.audienceClassId||(simulation.audienceClasses||[]).length?"CLASSES":"ALL",timingMode:simulation.totalTimeSeconds!=null?"TOTAL":"QUESTION",totalMinutes:simulation.totalTimeSeconds!=null?simulation.totalTimeSeconds/60:60,description:simulation.description??"",questions:[...(simulation.questions??[])].sort((a,b)=>a.order-b.order).map(q=>({...q,key:q.id||uid(),statementAfterImage:q.statementAfterImage??"",imageUrl:q.imageUrl??"",imageCaption:q.imageCaption??"",imageAlt:q.imageAlt??"",alternatives:[...(q.alternatives||[])].sort((a,b)=>String(a.letter||"").localeCompare(String(b.letter||""))).map(a=>({...a,key:a.id||uid(),imageUrl:a.imageUrl??"",imageCaption:a.imageCaption??"",text:a.text??""}))})),references:(Array.isArray(simulation.references)?simulation.references:[]).map(n=>({...n,key:uid(),title:n.title??"",text:n.text??"",imageUrl:n.imageUrl??"",imageAlt:n.imageAlt??""}))};
}
export function examPayload(form,publication,locked=false){
 const meta={title:clean(form.title),description:optional(form.description),...(typeof publication==="boolean"?{published:publication}:{})};
 if(locked)return meta;
 return {...meta,opensAt:form.opensAt?new Date(form.opensAt).toISOString():null,closesAt:form.closesAt?new Date(form.closesAt).toISOString():null,audienceClassIds:form.audienceMode==="CLASSES"?form.audienceClassIds:[],subject:form.subject,requiredPlan:"FREE",timePerQuestionsSecond:form.timingMode==="TOTAL"?120:Number(form.timePerQuestionsSecond),totalTimeSeconds:form.timingMode==="TOTAL"?Number(form.totalMinutes)*60:null,questions:form.questions.map((q,index)=>({order:index+1,subject:q.subject,topic:clean(q.topic),statement:clean(q.statement),statementAfterImage:optional(q.statementAfterImage),imageUrl:optional(q.imageUrl),imageAlt:optional(q.imageAlt),imageCaption:optional(q.imageCaption),alternatives:q.alternatives.map((a,i)=>({letter:String.fromCharCode(65+i),text:clean(a.text),isCorrect:!!a.isCorrect,imageUrl:optional(a.imageUrl),imageCaption:optional(a.imageCaption)}))})),references:form.references.map(n=>({from:Number(n.from),to:n.to==null||n.to===""?null:Number(n.to),title:optional(n.title),text:optional(n.text),imageUrl:optional(n.imageUrl),imageAlt:optional(n.imageAlt)}))};
}
export function validateExam(form,needsQuestions,allowed){
 if(form.audienceMode==="CLASSES"&&!form.audienceClassIds.length)return "Selecione ao menos uma turma específica.";
 if(Boolean(form.opensAt)!==Boolean(form.closesAt)||form.opensAt&&(!Number.isFinite(Date.parse(form.opensAt))||!Number.isFinite(Date.parse(form.closesAt))||Date.parse(form.closesAt)<=Date.parse(form.opensAt)))return "Informe abertura e encerramento válidos.";
 if(clean(form.title).length<2)return "Informe um título válido.";
 if(!allowed.includes(form.subject))return "Selecione uma matéria autorizada.";
 if(form.timingMode==="TOTAL"&&(!Number.isInteger(Number(form.totalMinutes))||Number(form.totalMinutes)<1||Number(form.totalMinutes)>1440))return "Informe a duração total de 1 a 1440 minutos inteiros.";
 if(form.timingMode!=="TOTAL"&&(!Number.isInteger(Number(form.timePerQuestionsSecond))||Number(form.timePerQuestionsSecond)<1||Number(form.timePerQuestionsSecond)>3600))return "Informe um tempo válido por questão (1 a 3600 segundos).";
 if(needsQuestions&&!form.questions.length)return "Cadastre ao menos uma questão antes de enviar ou publicar.";
 for(const [index,q] of form.questions.entries()){
  if(!allowed.includes(q.subject))return "Questão "+(index+1)+": matéria não autorizada.";
  if(!clean(q.statement)||!clean(q.topic))return "Questão "+(index+1)+": preencha enunciado e assunto.";
  if(q.alternatives.length<2||q.alternatives.length>8||q.alternatives.some(a=>!clean(a.text)&&!clean(a.imageUrl)))return "Questão "+(index+1)+": informe de duas a oito alternativas completas.";
  if(q.alternatives.filter(a=>a.isCorrect).length!==1)return "Questão "+(index+1)+": marque exatamente uma alternativa correta.";
 }
 for(const [index,n] of form.references.entries()){
  if(!clean(n.text)&&!clean(n.imageUrl))return "Nota "+(index+1)+": adicione texto ou imagem.";
  if(!Number.isInteger(Number(n.from))||Number(n.from)<1||Number(n.from)>form.questions.length||n.to!=null&&n.to!==""&&(!Number.isInteger(Number(n.to))||Number(n.to)<Number(n.from)||Number(n.to)>form.questions.length))return "Nota "+(index+1)+": informe um intervalo de questões válido.";
 }
 return "";
}
export const isArchived=s=>!!s?.deletedAt||s?.reviewStatus==="TRASH";
export const reviewLabel=s=>isArchived(s)?"TRASH":s.reviewStatus;

export function copyBankQuestions(items,offset=0){
 const questions=[],references=[];
 for(const item of items){
  const index=offset+questions.length+1;
  const {id:Id,order:Order,sourceTitle:SourceTitle,references:notes,alternatives,...data}=item;
  const questionKey=uid();
  questions.push({...data,key:questionKey,statementAfterImage:data.statementAfterImage??"",imageUrl:data.imageUrl??"",imageAlt:data.imageAlt??"",imageCaption:data.imageCaption??"",alternatives:alternatives.map(a=>({...a,key:uid(),text:a.text??"",imageUrl:a.imageUrl??"",imageCaption:a.imageCaption??""}))});
  for(const note of notes??[]){
   const {from:From,to:To,...content}=note;
   references.push({...content,title:content.title??"",text:content.text??"",imageUrl:content.imageUrl??"",imageAlt:content.imageAlt??"",from:index,to:index,key:uid(),bankQuestionKey:questionKey,sourceSimulationId:item.sourceSimulationId});
  }
 }
 return {questions,references};
}
