const {scheduled,audienceWhere,assertAudience,scheduleStatus,startRun,runFor}=require("./InstitutionExamSchedule");
const {activeInstitutionAccess,effectiveInstitutionModules,TRIAL_SELECT,institutionProfileWithRenewal,simulationSource,schoolOnlyPolicy}=require("./institutionContract");
const {COLORS}=require("./InstitutionBrandingService");
const {findSimulationExam,scopeFor}=require("./SimulationService");
const {createAttempt,getAttemptResult}=require("./AttemptService");
const {summarize,subjectsPerformance,percent}=require("./studentAnalytics");
const {displayName}=require("./studentRanking");
const {createHash}=require("node:crypto");
const fail=(message,status=403)=>Object.assign(new Error(message),{status,statusCode:status});

async function schoolContext(db,student,tenantCode=null){
 if(!student?.id||student.role!=="STUDENT"||student.status!=="ACTIVE")throw fail("Acesso não autorizado.",401);
 const code=student.institutionCode;
 let status=null,school=null;
 if(code&&student.studentType==="INSTITUTIONAL"){
  const schools=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:code,mode:"insensitive"}},select:{id:true,name:true,institutionCode:true,status:true,deletedAt:true},take:2});
  if(schools.length===1&&schools[0].status==="ACTIVE"&&!schools[0].deletedAt&&(!tenantCode||tenantCode===String(schools[0].institutionCode).toLowerCase())){
   const member=await db.institutionMembershipRequest.findFirst({where:{studentId:student.id,institutionId:schools[0].id,status:"APPROVED"},select:{id:true}});
   if(member){school=schools[0];status="APPROVED";}
  }
 }else if(tenantCode){
  const pending=await db.institutionMembershipRequest.findFirst({where:{studentId:student.id,status:"PENDING",institution:{is:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:tenantCode,mode:"insensitive"}}}},select:{institution:{select:{id:true,name:true,institutionCode:true,status:true}}}});
  if(pending){school=pending.institution;status="PENDING";}
 }
 if(!school)return {status:"UNLINKED",school:null,contractActive:false,modules:[],source:"NONE"};
 const profile=await institutionProfileWithRenewal(db,school.id,{...TRIAL_SELECT,moduleIds:true,brandColor:true,logoUrl:true,planStatus:true,planStartsAt:true,planEndsAt:true});
 const active=status==="APPROVED"&&activeInstitutionAccess(profile);
 const modules=active?effectiveInstitutionModules(profile):[];
 return {status,school:{id:school.id,name:school.name,code:school.institutionCode,color:COLORS.includes(profile?.brandColor)?profile.brandColor:"teal",hasLogo:!!profile?.logoUrl},contractActive:active,modules,source:simulationSource(modules)};
}
async function presentSchoolCatalog(db,school,rows,completed,runs=new Map()){
 const ownedIds=rows.filter(row=>row.privateSchoolExam).map(row=>row.id);
 const sources=ownedIds.length?await db.simulation.findMany({where:{id:{in:ownedIds},ownerInstitutionId:school.id},select:{id:true,createdByInstitutionMemberId:true}}):[];
 const creatorIds=[...new Set(sources.map(row=>row.createdByInstitutionMemberId).filter(Boolean))];
 const members=creatorIds.length?await db.institutionTeamMember.findMany({where:{id:{in:creatorIds},institutionId:school.id},select:{id:true,name:true,role:true,jobTitle:true,isMaster:true,active:true,avatarUrl:true}}):[];
 const people=new Map(members.map(member=>[member.id,member]));
 const creator=new Map(sources.map(source=>[source.id,people.get(source.createdByInstitutionMemberId)]));
 return rows.map(row=>{const person=creator.get(row.id);
  return {id:row.publicId,title:row.title,description:row.description,subject:row.subject,questions:row.questions?.length??0,timePerQuestionsSecond:row.timePerQuestionsSecond,totalTimeSeconds:row.totalTimeSeconds,origin:row.privateSchoolExam?"Simulado · "+school.name:"Simulado Vestibule",schoolExam:!!row.privateSchoolExam,authorName:row.privateSchoolExam?(person&&!person.isMaster?person.name:"Equipe pedagógica"):null,authorAvatarUrl:row.privateSchoolExam&&person?.active&&!person.isMaster?(person.avatarUrl||null):null,authorJobTitle:person&&!person.isMaster?person.jobTitle:null,authorRole:row.privateSchoolExam&&person?.role==="TEACHER"?"Professor(a)":"Responsável",opensAt:row.opensAt??null,closesAt:row.closesAt??null,scheduleStatus:scheduleStatus(row,new Date(),runs.get(row.id)),deadlineAt:runs.get(row.id)?.deadlineAt??null,completed:completed.has(row.id),resultId:completed instanceof Map?completed.get(row.id)??null:null};
 });
}
const subjects=new Set(["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"]);
function paging(query={}){
 const page=Number(query.page??1),pageSize=Number(query.pageSize??30);
 if(!Number.isSafeInteger(page)||page<1||page>100000||![30,50,100].includes(pageSize))throw fail("Paginação inválida.",400);
 return {page,pageSize,skip:(page-1)*pageSize};
}
function historyEntry(row){return {id:row.id,publicId:row.simulation.publicId,title:row.simulation.title,subject:row.simulation.subject,finishedAt:row.finishedAt,percentage:percent(row.answers.filter(a=>a.alternative?.isCorrect).length,row.answers.length)??0};}
async function catalogPage(db,student,tenantCode,query={}){
 const ctx=await schoolContext(db,student,tenantCode),{page,pageSize,skip}=paging(query);
 if(ctx.status!=="APPROVED"||!ctx.contractActive||ctx.source==="NONE")return {items:[],total:0,page,pageSize};
 const origin=query.origin??"all",subject=query.subject??"all",search=query.search??"";
 if(!["all","school","vestibule"].includes(origin)||subject!=="all"&&!subjects.has(subject)||typeof search!=="string"||search.length>150)throw fail("Filtros inválidos.",400);
 const policy=await schoolOnlyPolicy(db,student),term=search.trim(),filters=[scopeFor(policy),audienceWhere(student.id,ctx.school.id)];
 if(origin==="school")filters.push({ownerInstitutionId:ctx.school.id});
 if(origin==="vestibule")filters.push({ownerInstitutionId:null});
 if(subject!=="all")filters.push({subject});
 if(term){const staff=await db.institutionTeamMember.findMany({where:{institutionId:ctx.school.id,name:{contains:term,mode:"insensitive"}},select:{id:true}});filters.push({OR:[{title:{contains:term,mode:"insensitive"}},{description:{contains:term,mode:"insensitive"}},...(staff.length?[{ownerInstitutionId:ctx.school.id,createdByInstitutionMemberId:{in:staff.map(m=>m.id)}}]:[])]});}
 const where={AND:filters};
 const [rows,total]=await db.$transaction([db.simulation.findMany({where,select:{id:true,publicId:true,title:true,description:true,subject:true,timePerQuestionsSecond:true,totalTimeSeconds:true,ownerInstitutionId:true,opensAt:true,closesAt:true,audienceClassId:true,audienceClasses:{select:{classId:true}},_count:{select:{questions:true}}},skip,take:pageSize,orderBy:[{reviewedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}]}),db.simulation.count({where})]);
 const attempts=rows.length?await db.attempt.findMany({where:{studentId:student.id,institutionId:ctx.school.id,deletedAt:null,simulationId:{in:rows.map(r=>r.id)}},select:{id:true,simulationId:true},orderBy:[{registeredAt:"desc"},{id:"desc"}]}):[];
 const completed=new Map();for(const a of attempts)if(!completed.has(a.simulationId))completed.set(a.simulationId,a.id);
 const scheduledIds=rows.filter(scheduled).map(row=>row.id);
 const runs=scheduledIds.length?await db.institutionExamRun.findMany({where:{institutionId:ctx.school.id,studentId:student.id,simulationId:{in:scheduledIds}}}):[];
 const items=await presentSchoolCatalog(db,ctx.school,rows.map(row=>({...row,privateSchoolExam:row.ownerInstitutionId===ctx.school.id,questions:{length:row._count.questions}})),completed,new Map(runs.map(run=>[run.simulationId,run])));
 return {items,total,page,pageSize};
}
async function historyPage(db,student,tenantCode,query={}){
 const ctx=await schoolContext(db,student,tenantCode),{page,pageSize,skip}=paging(query);
 if(ctx.status!=="APPROVED")return {items:[],total:0,page,pageSize};
 const where={studentId:student.id,institutionId:ctx.school.id,deletedAt:null};
 const [rows,total]=await db.$transaction([db.attempt.findMany({where,select:{id:true,finishedAt:true,simulation:{select:{publicId:true,title:true,subject:true}},answers:{select:{alternative:{select:{isCorrect:true}}}}},skip,take:pageSize,orderBy:[{registeredAt:"desc"},{id:"desc"}]}),db.attempt.count({where})]);
 return {items:rows.map(historyEntry),total,page,pageSize};
}
async function rankingPage(db,student,tenantCode,query={}){
 const ctx=await schoolContext(db,student,tenantCode),{page,pageSize,skip}=paging(query);
 if(ctx.status!=="APPROVED"||!ctx.contractActive||ctx.source==="NONE")return {items:[],total:0,page,pageSize,myRank:null};
 const schoolId=ctx.school.id,code=ctx.school.code;
 const rows=await db.$queryRaw`
 WITH eligible AS (
  SELECT s.id,s.name,s.nickname FROM "Student" s WHERE s.role='STUDENT' AND s.status='ACTIVE' AND s."deletedAt" IS NULL AND s."studentType"='INSTITUTIONAL' AND LOWER(s."institutionCode")=LOWER(${code})
   AND EXISTS(SELECT 1 FROM "InstitutionMembershipRequest" m WHERE m."studentId"=s.id AND m."institutionId"=${schoolId} AND m.status='APPROVED')
 ), per_attempt AS (
  SELECT a."studentId",a."simulationId",AVG(CASE WHEN alt."isCorrect" THEN 100.0 ELSE 0.0 END) score
  FROM "Attempt" a JOIN eligible e ON e.id=a."studentId" JOIN "AttemptAnswer" aa ON aa."attemptId"=a.id LEFT JOIN "Alternative" alt ON alt.id=aa."alternativeId"
  WHERE a."institutionId"=${schoolId} AND a."deletedAt" IS NULL GROUP BY a.id,a."studentId",a."simulationId"
 ), best AS (SELECT "studentId","simulationId",MAX(score) score FROM per_attempt GROUP BY "studentId","simulationId"),
 stats AS (SELECT "studentId",ROUND(AVG(score),1) score,COUNT(*) exams FROM best GROUP BY "studentId"),
 ranked AS (SELECT e.id,e.name,e.nickname,stats.score,stats.exams,RANK() OVER (ORDER BY stats.score DESC) rank,COUNT(*) OVER() total FROM stats JOIN eligible e ON e.id=stats."studentId"),
 view AS (SELECT *,MAX(CASE WHEN id=${student.id} THEN rank END) OVER() "myRank" FROM ranked)
 SELECT * FROM view ORDER BY rank,id OFFSET ${skip} LIMIT ${pageSize}
 `;
 const items=rows.map(row=>({id:createHash("sha256").update(schoolId+":"+row.id).digest("hex").slice(0,24),rank:Number(row.rank),displayName:displayName(row.name,row.nickname),accuracy:Number(row.score),attempts:Number(row.exams),isCurrentStudent:row.id===student.id}));
 return {items,total:Number(rows[0]?.total??0),page,pageSize,myRank:rows[0]?.myRank==null?null:Number(rows[0].myRank)};
}
async function overview(db,student,tenantCode){
 const ctx=await schoolContext(db,student,tenantCode);
 const visible={status:ctx.status,school:ctx.school,learningAvailable:ctx.contractActive&&ctx.source!=="NONE",reportsAvailable:ctx.modules.includes("relatorios"),essaysAvailable:ctx.modules.some(id=>id==="redacao"||id==="redacao_ia")};
 if(ctx.status!=="APPROVED"||student.schoolProfilePending===true)return {...visible,learningAvailable:false,reportsAvailable:false,essaysAvailable:false,summary:summarize([]),history:[],subjects:[],catalog:[]};
 const attempts=await db.attempt.findMany({where:{studentId:student.id,institutionId:ctx.school.id,deletedAt:null},orderBy:[{registeredAt:"desc"},{id:"desc"}],select:{id:true,startedAt:true,finishedAt:true,registeredAt:true,simulation:{select:{id:true,publicId:true,title:true,subject:true}},answers:{select:{alternative:{select:{isCorrect:true}},question:{select:{id:true,subject:true,topic:true}}}}}});
 const catalog=ctx.contractActive&&ctx.source!=="NONE"?(await catalogPage(db,student,tenantCode)).items:[];
 const history=attempts.slice(0,30).map(historyEntry);
 return {...visible,summary:summarize(attempts),subjects:ctx.modules.includes("relatorios")?subjectsPerformance(attempts):[],history,catalog};
}
async function schoolExam(db,student,tenantCode,publicId,{start=false}={}){
 const ctx=await schoolContext(db,student,tenantCode);
 if(ctx.status!=="APPROVED"||!ctx.contractActive||ctx.source==="NONE")throw fail("A avaliação institucional está indisponível.");
 // All institutional starts and simulation edits use the same row lock.
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "publicId" = ${publicId} AND ("ownerInstitutionId" IS NULL OR "ownerInstitutionId" = ${ctx.school.id}) FOR UPDATE`;
  const exam=await findSimulationExam(publicId,student,tx,{schoolOnly:true});
  if(!exam?.institutional)throw fail("Simulado não encontrado nesta instituição.",404);
  const row=await tx.simulation.findUnique({where:{publicId},select:{id:true,ownerInstitutionId:true,opensAt:true,closesAt:true,audienceClassId:true,audienceClasses:{select:{classId:true}},totalTimeSeconds:true,timePerQuestionsSecond:true,_count:{select:{questions:true}}}});
  const now=new Date(),run=await runFor(tx,row,student.id,ctx.school.id);
  if(!run)await assertAudience(tx,row,student.id,ctx.school.id);
  const status=scheduleStatus(row,now,run);
  const meta={opensAt:row.opensAt,closesAt:row.closesAt,scheduleStatus:status,questionCount:row._count.questions};
  if(!exam.attemptAccess?.canStart)return {...exam,...meta,questions:[]};
  if(scheduled(row)){
   if(status==="UPCOMING"||status==="ENDED")return {...exam,...meta,questions:[],references:[],attemptAccess:{...exam.attemptAccess,canStart:false,blockedReason:status}};
   if(!start&&!run)return {...exam,...meta,questions:[],references:[],requiresStart:true};
   const activeRun=run||await startRun(tx,row,student.id,ctx.school.id,now);
   return {...exam,...meta,scheduleStatus:"IN_PROGRESS",attemptStartedAt:activeRun.startedAt,deadlineAt:activeRun.deadlineAt,serverNow:now};
  }
  return {...exam,...meta};
 },{isolationLevel:"Serializable"}).catch(error=>{if(["P2034","P2002"].includes(error.code))throw fail("A avaliação foi atualizada. Tente novamente.",409);throw error;});
}
async function submitSchoolExam(db,student,tenantCode,publicId,input){
 const ctx=await schoolContext(db,student,tenantCode);
 if(ctx.status!=="APPROVED"||!ctx.contractActive||ctx.source==="NONE")throw fail("A avaliação institucional está indisponível.");
 const result=await createAttempt(publicId,input,student,db,{schoolOnly:true});
 return {attemptId:result.attemptId,simulationId:result.simulationId,finishedAt:result.finishedAt,institutional:true};
}
async function schoolResult(db,student,tenantCode,publicId,attemptId){
 const ctx=await schoolContext(db,student,tenantCode);
 if(ctx.status!=="APPROVED")throw fail("Vínculo institucional indisponível.");
 return getAttemptResult(publicId,attemptId,student,{schoolOnly:true,institutionId:ctx.school.id,schoolReports:ctx.modules.includes("relatorios")});
}
module.exports={presentSchoolCatalog,catalogPage,historyPage,rankingPage,schoolContext,overview,schoolExam,submitSchoolExam,schoolResult};
