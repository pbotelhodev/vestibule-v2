const {activeInstitutionContract,simulationSource}=require("./institutionContract");
const {COLORS}=require("./InstitutionBrandingService");
const {findSimulationCatalog,findSimulationExam}=require("./SimulationService");
const {createAttempt,getAttemptResult}=require("./AttemptService");
const {summarize,subjectsPerformance,percent}=require("./studentAnalytics");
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
 const profile=await db.institutionProfile.findUnique({where:{institutionId:school.id},select:{moduleIds:true,brandColor:true,logoUrl:true,planStatus:true,planStartsAt:true,planEndsAt:true}});
 const active=status==="APPROVED"&&activeInstitutionContract(profile);
 const modules=active?(profile.moduleIds||[]):[];
 return {status,school:{id:school.id,name:school.name,code:school.institutionCode,color:COLORS.includes(profile?.brandColor)?profile.brandColor:"teal",hasLogo:!!profile?.logoUrl},contractActive:active,modules,source:simulationSource(modules)};
}
async function presentSchoolCatalog(db,school,rows,completed){
 const ownedIds=rows.filter(row=>row.privateSchoolExam).map(row=>row.id);
 const sources=ownedIds.length?await db.simulation.findMany({where:{id:{in:ownedIds},ownerInstitutionId:school.id},select:{id:true,createdByInstitutionMemberId:true}}):[];
 const creatorIds=[...new Set(sources.map(row=>row.createdByInstitutionMemberId).filter(Boolean))];
 const members=creatorIds.length?await db.institutionTeamMember.findMany({where:{id:{in:creatorIds},institutionId:school.id},select:{id:true,name:true,role:true,isMaster:true}}):[];
 const people=new Map(members.map(member=>[member.id,member]));
 const creator=new Map(sources.map(source=>[source.id,people.get(source.createdByInstitutionMemberId)]));
 return rows.map(row=>{const person=creator.get(row.id);
  return {id:row.publicId,title:row.title,description:row.description,subject:row.subject,questions:row.questions?.length??0,timePerQuestionsSecond:row.timePerQuestionsSecond,totalTimeSeconds:row.totalTimeSeconds,origin:row.privateSchoolExam?"Simulado · "+school.name:"Simulado Vestibule",schoolExam:!!row.privateSchoolExam,authorName:row.privateSchoolExam?(person&&!person.isMaster?person.name:"Equipe pedagógica"):"Equipe Vestibule",authorRole:row.privateSchoolExam&&person?.role==="TEACHER"?"Professor(a)":"Responsável",completed:completed.has(row.id)};
 });
}
async function overview(db,student,tenantCode){
 const ctx=await schoolContext(db,student,tenantCode);
 const visible={status:ctx.status,school:ctx.school,learningAvailable:ctx.contractActive&&ctx.source!=="NONE",reportsAvailable:ctx.modules.includes("relatorios")};
 if(ctx.status!=="APPROVED")return {...visible,summary:summarize([]),history:[],subjects:[],catalog:[]};
 const attempts=await db.attempt.findMany({where:{studentId:student.id,institutionId:ctx.school.id,deletedAt:null},orderBy:[{registeredAt:"desc"},{id:"desc"}],select:{id:true,startedAt:true,finishedAt:true,registeredAt:true,simulation:{select:{id:true,publicId:true,title:true,subject:true}},answers:{select:{alternative:{select:{isCorrect:true}},question:{select:{id:true,subject:true,topic:true}}}}}});
 const completed=new Set(attempts.map(row=>row.simulation.id));
 const catalog=ctx.contractActive&&ctx.source!=="NONE"?await presentSchoolCatalog(db,ctx.school,await findSimulationCatalog(db,student,{schoolOnly:true}),completed):[];
 const history=attempts.slice(0,100).map(row=>({id:row.id,publicId:row.simulation.publicId,title:row.simulation.title,subject:row.simulation.subject,finishedAt:row.finishedAt,percentage:percent(row.answers.filter(a=>a.alternative?.isCorrect).length,row.answers.length)??0}));
 return {...visible,summary:summarize(attempts),subjects:ctx.modules.includes("relatorios")?subjectsPerformance(attempts):[],history,catalog};
}
async function schoolExam(db,student,tenantCode,publicId){
 const ctx=await schoolContext(db,student,tenantCode);
 if(ctx.status!=="APPROVED"||!ctx.contractActive||ctx.source==="NONE")throw fail("A avaliação institucional está indisponível.");
 const exam=await findSimulationExam(publicId,student,db,{schoolOnly:true});
 if(!exam?.institutional)throw fail("Simulado não encontrado nesta instituição.",404);
 return exam;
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
module.exports={presentSchoolCatalog,schoolContext,overview,schoolExam,submitSchoolExam,schoolResult};
