const {contextFor,fail}=require("./InstitutionPortalAuthService");
const {institutionStudentWhere}=require("./InstitutionPeopleService");
const SUBJECTS=["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"];
const LABELS={GERAL:"Geral",MATEMATICA:"Matemática",PORTUGUES:"Português",FISICA:"Física",QUIMICA:"Química",BIOLOGIA:"Biologia",FILOSOFIA:"Filosofia",SOCIOLOGIA:"Sociologia",TECNOLOGIA:"Tecnologia",INGLES:"Inglês",ESPANHOL:"Espanhol",HISTORIA:"História",GEOGRAFIA:"Geografia"};
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const localDate=now=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
function parseFilters(q={},now=new Date()){
 const date=(v,label)=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(+new Date(v+"T00:00:00Z"))||new Date(v+"T00:00:00Z").toISOString().slice(0,10)!==v)throw fail("Data "+label+" inválida.");return v;};
 const today=localDate(now);
 const start=date(q.start??today.slice(0,7)+"-01","inicial"),end=date(q.end??today,"final");
 const from=new Date(start+"T00:00:00-03:00"),until=new Date(+new Date(end+"T00:00:00-03:00")+86400000);
 if(until<=from||until-from>366*86400000)throw fail("Selecione um intervalo de até 366 dias.");
 const id=v=>{if(v==null||v==="")return null;if(typeof v!=="string"||v.length>120)throw fail("Filtro inválido.");return v;};
 const subject=q.subject||null;if(subject&&!SUBJECTS.includes(subject))throw fail("Matéria inválida.");
 return {start,end,from,until,subject,studentId:id(q.studentId),classId:id(q.classId)};
}
async function authorized(tx,actor,now){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const ctx=await contextFor(tx,actor.id,actor.institutionId,now);
 if(!ctx||!["ADMIN","MANAGER","TEACHER"].includes(ctx.member.role)||!ctx.contract.active||!ctx.contract.moduleIds.includes("relatorios"))throw fail("Relatórios avançados indisponíveis no seu acesso.",403);
 return ctx;
}
function scopedExams(ctx){
 const id=ctx.institution.id;
 if(ctx.member.role!=="TEACHER")return {deletedAt:null};
 const subjects=ctx.member.subjects||[];
 return {ownerInstitutionId:id,createdByInstitutionMemberId:ctx.member.id,subject:{in:subjects},questions:{every:{subject:{in:subjects}}},deletedAt:null};
}
async function eligible(tx,ctx,filters){
 const institutionId=ctx.institution.id;
 const where={...institutionStudentWhere(ctx),status:"ACTIVE",accountScope:"SCHOOL:"+institutionId};
 if(filters.studentId)where.id=filters.studentId;
 if(filters.classId){
  const cls=await tx.institutionClass.findFirst({where:{id:filters.classId,institutionId,archivedAt:null},select:{id:true}});
  if(!cls)throw fail("Turma não disponível.",404);
  const memberships=await tx.institutionClassEnrollment.findMany({where:{classId:cls.id,institutionClass:{institutionId,archivedAt:null}},select:{studentId:true}});
  where.AND=[{id:{in:memberships.map(x=>x.studentId)}}];
 }
 // The teacher may only identify students represented in their own valid school deliveries.
 if(ctx.member.role==="TEACHER"){
  const groups=await tx.attempt.groupBy({by:["studentId"],where:{institutionId,deletedAt:null,simulation:scopedExams(ctx)}});
  where.AND=[...(where.AND||[]),{id:{in:groups.map(x=>x.studentId)}}];
 }
 const students=await tx.student.findMany({where,select:{id:true,name:true},orderBy:[{name:"asc"},{id:"asc"}],take:10001});
 if(students.length>10000)throw fail("Há muitos estudantes. Selecione uma turma para emitir o relatório.",422);
 if(filters.studentId&&!students.length)throw fail("Estudante não disponível no escopo selecionado.",404);
 return students;
}
async function options(db,actor,query={},now=new Date()){
 const filters=parseFilters(query,now);
 return db.$transaction(async tx=>{
  const ctx=await authorized(tx,actor,now),institutionId=ctx.institution.id;
  const students=await eligible(tx,ctx,{...filters,studentId:null,classId:null});
  const classWhere={institutionId,archivedAt:null,...(ctx.member.role==="TEACHER"?{enrollments:{some:{studentId:{in:students.map(s=>s.id)}}}}:{})};
  const classes=await tx.institutionClass.findMany({where:classWhere,select:{id:true,name:true},orderBy:{name:"asc"}});
  const memberships=students.length?await tx.institutionClassEnrollment.findMany({where:{studentId:{in:students.map(s=>s.id)},institutionClass:{institutionId,archivedAt:null}},select:{classId:true,studentId:true}}):[];
  const classMap=new Map();
  for(const row of memberships){if(!classMap.has(row.studentId))classMap.set(row.studentId,[]);classMap.get(row.studentId).push(row.classId);}
  const subjects=ctx.member.role==="TEACHER"?ctx.member.subjects||[]:SUBJECTS;
  return {students:students.map(s=>({...s,classIds:classMap.get(s.id)||[]})),classes,subjects:subjects.map(id=>({id,name:LABELS[id]})),defaults:{start:filters.start,end:filters.end}};
 },{isolationLevel:"RepeatableRead",timeout:30000});
}
function summarizeRows(attempts,students,classesByStudent,subject=null){
 const byStudent=new Map(students.map(s=>[s.id,s.name])),rows=new Map(),attemptSet=new Set(),participants=new Set();
 let questions=0,correct=0,blank=0;
 for(const attempt of attempts){
  if(!byStudent.has(attempt.studentId))continue;
  for(const a of attempt.answers){
   const s=a.question?.subject;
   if(!s||subject&&s!==subject||a.question.simulationId!==attempt.simulationId)continue;
   const key=JSON.stringify([attempt.studentId,s]);
   const cls=classesByStudent.get(attempt.studentId)||[];
   if(!rows.has(key))rows.set(key,{studentId:attempt.studentId,student:byStudent.get(attempt.studentId),classNames:cls.join(", ")||"Sem turma ativa",subject:s,questions:0,correct:0,blank:0,attemptIds:new Set()});
   const row=rows.get(key);row.questions++;questions++;row.attemptIds.add(attempt.id);attemptSet.add(attempt.id);participants.add(attempt.studentId);
   if(a.alternative?.questionId===a.question.id&&a.alternative.isCorrect){row.correct++;correct++;}
   if(!a.alternative){row.blank++;blank++;}
  }
 }
 const result=[...rows.values()].map(({attemptIds,...row})=>({...row,attempts:attemptIds.size,accuracy:pct(row.correct,row.questions)})).sort((a,b)=>a.student.localeCompare(b.student,"pt-BR")||a.subject.localeCompare(b.subject)||a.studentId.localeCompare(b.studentId));
 return {summary:{attempts:attemptSet.size,participants:participants.size,questions,correct,blank,accuracy:pct(correct,questions)},rows:result};
}
async function report(db,actor,query={},now=new Date()){
 const filters=parseFilters(query,now);
 return db.$transaction(async tx=>{
  const ctx=await authorized(tx,actor,now),id=ctx.institution.id;
  if(ctx.member.role==="TEACHER"&&filters.subject&&!(ctx.member.subjects||[]).includes(filters.subject))throw fail("Matéria fora do seu escopo.",403);
  const students=await eligible(tx,ctx,filters);
  const ids=students.map(s=>s.id);
  const memberships=ids.length?await tx.institutionClassEnrollment.findMany({where:{studentId:{in:ids},institutionClass:{institutionId:id,archivedAt:null}},select:{studentId:true,institutionClass:{select:{name:true}}},orderBy:{institutionClass:{name:"asc"}}}):[];
  const classesByStudent=new Map();
  for(const m of memberships){if(!classesByStudent.has(m.studentId))classesByStudent.set(m.studentId,[]);classesByStudent.get(m.studentId).push(m.institutionClass.name);}
  const subjectWhere=filters.subject?{subject:filters.subject}:ctx.member.role==="TEACHER"?{subject:{in:ctx.member.subjects||[]}}:{};
  const where={institutionId:id,deletedAt:null,studentId:{in:ids},registeredAt:{gte:filters.from,lt:new Date(Math.min(+filters.until,+now))},simulation:scopedExams(ctx)};
  if(Object.keys(subjectWhere).length)where.answers={some:{question:subjectWhere}};
  const attempts=ids.length?await tx.attempt.findMany({where,orderBy:{registeredAt:"desc"},take:5001,select:{id:true,studentId:true,simulationId:true,answers:{where:{question:subjectWhere},select:{question:{select:{id:true,simulationId:true,subject:true}},alternative:{select:{questionId:true,isCorrect:true}}}}}}):[];
  if(attempts.length>5000)throw fail("Muitas avaliações neste intervalo. Reduza o período ou selecione uma turma.",422);
  const report=summarizeRows(attempts,students,classesByStudent,filters.subject);
  return {institution:ctx.institution.name,period:{start:filters.start,end:filters.end},generatedAt:now.toISOString(),scope:ctx.member.role==="TEACHER"?"Professor: avaliações próprias e matérias atribuídas":"Gestão: avaliações institucionais",...report};
 },{isolationLevel:"RepeatableRead",timeout:30000});
}
module.exports={parseFilters,scopedExams,summarizeRows,report,options,LABELS};