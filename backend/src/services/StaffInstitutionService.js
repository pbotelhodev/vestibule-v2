const {effectivePlan}=require("./subscriptionPeriod");
const {hasStaffRole}=require("./staffRoles");
const TEAM_ROLES=["TEACHER","MANAGER","ADMIN"];
const PLAN_STATUSES=["NOT_CONFIGURED","PROPOSED","ACTIVE","SUSPENDED","ENDED"];
const {normalizeContractModules,TRIAL_SELECT,trialInfo,institutionProfileWithRenewal}=require("./institutionContract");
const {billableStudentWhere,billingProjection}=require("./institutionBilling");
const {PRICING_FIELDS,pricingShape,normalizePricingPatch,validatePricing}=require("./institutionPricing"); const contactFields=["cnpj","city","phone","responsibleName"];
const planFields=[...PRICING_FIELDS,"seatLimit","moduleIds","billingCycle","pricePerStudentCents","planStatus","planStartsAt","planEndsAt"];
const profileFields=[...contactFields,...planFields];
const institutionSelect={id:true,name:true,email:true,status:true,institutionCode:true,createdAt:true,updatedAt:true};
const studentSelect={id:true,name:true,nickname:true,email:true,status:true,planActive:true,planExpiresAt:true,createdAt:true,lastLoginAt:true};
const simulationSelect={id:true,publicId:true,title:true,subject:true,requiredPlan:true,published:true,ownerInstitutionId:true};
const teamSelect={id:true,name:true,email:true,phone:true,role:true,jobTitle:true,isMaster:true,active:true,subjects:true,avatarUrl:true,createdAt:true,updatedAt:true};
const profileSelect={...TRIAL_SELECT,institutionId:true,brandColor:true,logoUrl:true,address:true,...Object.fromEntries(profileFields.map(field=>[field,true]))};
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const contains=value=>({contains:value,mode:"insensitive"});
const validId=value=>typeof value==="string"&&value.length>=1&&value.length<=120&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
const guard=staff=>{if(staff?.active!==true||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);};
const idValue=value=>{if(!validId(value))throw fail("Identificador inválido.");return value;};
const pickInput=(input,allowed)=>{
  if(!input||typeof input!=="object"||Array.isArray(input)||!Object.keys(input).length||Object.keys(input).some(k=>!allowed.includes(k)))throw fail("Dados inválidos.");
  return input;
};
const pageQuery=(query={})=>{
  if(!query||typeof query!=="object"||Array.isArray(query))throw fail("Filtros inválidos.");
  const parse=(v,d,m)=>v==null||v===""?d:typeof v!=="string"&&typeof v!=="number"?null:/^\d+$/.test(String(v))&&Number(v)>=1&&Number(v)<=m?Number(v):null;
  const page=parse(query.page,1,1000000),pageSize=parse(query.pageSize,20,100);
  if(!page||!pageSize||(query.search!=null&&typeof query.search!=="string"))throw fail("Filtros inválidos.");
  return {page,pageSize,skip:(page-1)*pageSize,take:pageSize,search:(query.search||"").trim().slice(0,100)};
};
const paginate=(rows,total,p)=>({items:rows,total,page:p.page,pageSize:p.pageSize});
const readTx=(db,fn)=>db.$transaction(fn,{isolationLevel:"RepeatableRead"});
const writeTx=async(db,fn)=>{
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(e){if(e.code==="P2002"||e.code==="P2034")throw fail("Alteração concorrente ou registro duplicado. Tente novamente.",409);throw e;}
};
const audit=(db,staff,action,targetType,targetId,details)=>db.staffAudit.create({data:{actorStudentId:staff.studentId,action,targetType,targetId,details}});

async function institutionById(db,id){
  const institution=await db.student.findFirst({where:{id:idValue(id),role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null},select:institutionSelect});
  if(!institution)throw fail("Instituição não encontrada.",404);
  return institution;
}

// The existing student linkage stores only the canonical institutional code, not a foreign ID.
// Fail closed on ambiguous codes; never combine students from two school accounts.
async function studentsScope(db,institution){
  const code=institution.institutionCode;
  if(!code)return {role:"STUDENT",studentType:"INSTITUTIONAL",id:{in:[]}};
  const matches=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:code,mode:"insensitive"}},select:{id:true},take:2});
  if(matches.length!==1||matches[0].id!==institution.id)throw fail("O código institucional é ambíguo. Regularize o cadastro antes de consultar alunos.",409);
  return {role:"STUDENT",status:{not:"DELETED"},studentType:"INSTITUTIONAL",institutionCode:code,accountScope:"SCHOOL:"+institution.id,deletedAt:null};
}
const chunks=(arr,size=1000)=>Array.from({length:Math.ceil(arr.length/size)},(_,i)=>arr.slice(i*size,(i+1)*size));
async function allStudentIds(db,scope){
  const rows=await db.student.findMany({where:scope,select:{id:true}});
  return rows.map(row=>row.id);
}
async function groupedAttempts(db,studentIds,by,institutionId){
  const result=[];
  for(const ids of chunks(studentIds)){
    const grouped=await db.attempt.groupBy({by,where:{studentId:{in:ids},deletedAt:null,simulation:{OR:[{ownerInstitutionId:null},{ownerInstitutionId:institutionId}]}},_count:{_all:true}});
    result.push(...grouped);
  }
  return result;
}
const sumCount=(map,key,count)=>map.set(key,(map.get(key)||0)+count);
function institutionAttemptStats(groups){
  const students=new Set(),simulations=new Map();let totalAttempts=0;
  for(const group of groups){
    students.add(group.studentId);sumCount(simulations,group.simulationId,group._count._all);
    totalAttempts+=group._count._all;
  }
  return {participatingStudents:students.size,totalAttempts,simulations};
}
function emptyProfile(id){
  return {institutionId:id,cnpj:null,city:null,phone:null,responsibleName:null,
    seatLimit:null,moduleIds:[],billingCycle:null,pricePerStudentCents:null,...pricingShape(null),
    planStatus:"NOT_CONFIGURED",planStartsAt:null,planEndsAt:null};
}
async function getDetail(db,staff,id){
  guard(staff);
  return readTx(db,async tx=>{
    const institution=await institutionById(tx,id);
    const linked=await studentsScope(tx,institution);
    const [profile,ids,activeStudents,assigned,teamCount,activeTeamMembers,owned,billableStudents]=await Promise.all([
      tx.institutionProfile.findUnique({where:{institutionId:id},select:profileSelect}),
      allStudentIds(tx,linked),tx.student.count({where:{...linked,status:"ACTIVE"}}),
      tx.institutionSimulation.findMany({where:{institutionId:id},select:{simulationId:true}}),
      tx.institutionTeamMember.count({where:{institutionId:id}}),
      tx.institutionTeamMember.count({where:{institutionId:id,active:true}}),
      tx.simulation.findMany({where:{ownerInstitutionId:id,deletedAt:null},select:{id:true}}),
      tx.student.count({where:billableStudentWhere(institution)}),
    ]);
    const groups=await groupedAttempts(tx,ids,["studentId","simulationId"],id);
    const attemptStats=institutionAttemptStats(groups);
    const allSimulations=new Set([...assigned.map(a=>a.simulationId),...owned.map(x=>x.id),...attemptStats.simulations.keys()]);
    return {institution,profile:{...(profile??emptyProfile(id)),trial:trialInfo(profile)},billing:billingProjection(profile,billableStudents,new Date(),institution.status==="ACTIVE"),stats:{totalStudents:ids.length,activeStudents,billableStudents,
      participatingStudents:attemptStats.participatingStudents,totalAttempts:attemptStats.totalAttempts,
      totalSimulations:allSimulations.size,assignedSimulations:assigned.length,totalTeamMembers:teamCount,activeTeamMembers}};
  });
}
const maskEmail=email=>{
  if(typeof email!=="string")return null;
  const at=email.lastIndexOf("@");if(at<1)return "•••";
  const local=email.slice(0,at),domain=email.slice(at+1);const dot=domain.lastIndexOf(".");
  return local.slice(0,1)+"•••@"+domain.slice(0,1)+"•••"+(dot>0?domain.slice(dot):"");
};
async function listStudents(db,staff,id,query={}){
  guard(staff);const p=pageQuery(query);
  return readTx(db,async tx=>{
    const institution=await institutionById(tx,id);const scope=await studentsScope(tx,institution);
    const where={...scope};
    if(p.search){where.OR=[{name:contains(p.search)},{nickname:contains(p.search)}];if(hasStaffRole(staff,"ADMIN"))where.OR.push({email:contains(p.search)});}
    const [students,total]=await Promise.all([
      tx.student.findMany({where,select:studentSelect,skip:p.skip,take:p.take,orderBy:[{name:"asc"},{id:"asc"}]}),
      tx.student.count({where})
    ]);
    const attempts=await groupedAttempts(tx,students.map(s=>s.id),["studentId"],id);
    const counts=new Map(attempts.map(group=>[group.studentId,group._count._all]));
    return paginate(students.map(s=>({id:s.id,name:s.name,nickname:s.nickname,email:hasStaffRole(staff,"ADMIN")?s.email:maskEmail(s.email),status:s.status,
      planActive:effectivePlan(s).toUpperCase(),planExpiresAt:s.planExpiresAt,createdAt:s.createdAt,lastLoginAt:s.lastLoginAt,attemptCount:counts.get(s.id)||0})),total,p);
  });
}
async function setStudentStatus(db,staff,institutionId,studentId,input){
  guard(staff);if(!hasStaffRole(staff,"ADMIN"))throw fail("Somente a administração pode alterar o status do aluno.",403);
  const body=pickInput(input,["status","reason"]);
  if(!["ACTIVE","SUSPENDED"].includes(body.status))throw fail("Status inválido.");
  const reason=body.status==="SUSPENDED"?(body.reason||"INSTITUTION"):null;
  if(body.status==="SUSPENDED"&&(!["INSTITUTION","REVIEW","SECURITY","TERMS","REQUEST"].includes(reason)||!require("./accountStatusReasons").reasonText("SUSPENDED",reason)))throw fail("Motivo inválido.");
  if(body.status==="ACTIVE"&&body.reason!=null)throw fail("Não informe motivo ao reativar.");
  return writeTx(db,async tx=>{
    const institution=await institutionById(tx,institutionId);
    if(!institution.institutionCode)throw fail("Instituição sem código válido.",409);
    const scope=await studentsScope(tx,institution);
    const where={...scope,id:idValue(studentId),staffAccess:{is:null},membershipApplications:{some:{institutionId:institution.id,status:"APPROVED"}},status:body.status==="ACTIVE"?"SUSPENDED":"ACTIVE"};
    const current=await tx.student.findFirst({where,select:{id:true,status:true}});
    if(!current)throw fail("Aluno não encontrado, vínculo não aprovado ou status incompatível.",404);
    const updated=await tx.student.updateMany({where,data:{status:body.status,statusReason:reason}});
    if(updated.count!==1)throw fail("A conta foi alterada. Atualize e tente novamente.",409);
    await tx.studentSession.deleteMany({where:{studentId:current.id}});
    await tx.studentLoginGrant.deleteMany({where:{studentId:current.id}});
    await audit(tx,staff,"UPDATE_INSTITUTION_STUDENT_STATUS","STUDENT",current.id,{institutionId:institution.id,previousStatus:current.status,status:body.status,reason});
    return {id:current.id,status:body.status,statusReason:reason};
  });
}
const toSimulation=(row,assignments,counts)=>({owned:!!row.ownerInstitutionId,id:row.id,publicId:row.publicId,title:row.title,subject:row.subject,requiredPlan:row.requiredPlan,published:row.published,
  assigned:assignments.has(row.id),assignedAt:assignments.get(row.id)??null,attemptCount:counts.get(row.id)||0});
async function listSimulations(db,staff,id,query={}){
  guard(staff);const p=pageQuery(query);
  return readTx(db,async tx=>{
    const institution=await institutionById(tx,id);const scope=await studentsScope(tx,institution);
    const [studentIds,records]=await Promise.all([allStudentIds(tx,scope),
      tx.institutionSimulation.findMany({where:{institutionId:id},select:{simulationId:true,createdAt:true}})]);
    const assignments=new Map(records.map(a=>[a.simulationId,a.createdAt]));
    const groups=await groupedAttempts(tx,studentIds,["simulationId"],id);
    const counts=new Map();for(const g of groups)sumCount(counts,g.simulationId,g._count._all);
    const simulationIds=[...new Set([...assignments.keys(),...counts.keys()])];
    const where={OR:[{ownerInstitutionId:id},{ownerInstitutionId:null,id:{in:simulationIds}}],deletedAt:null};
    if(p.search)where.AND=[{OR:[{title:contains(p.search)},{publicId:contains(p.search)}]}];
    const [rows,total]=await Promise.all([tx.simulation.findMany({where,select:simulationSelect,skip:p.skip,take:p.take,orderBy:[{title:"asc"},{id:"asc"}]}),tx.simulation.count({where})]);
    return paginate(rows.map(row=>toSimulation(row,assignments,counts)),total,p);
  });
}
async function listCatalog(db,staff,id,query={}){
  guard(staff);const p=pageQuery(query);
  return readTx(db,async tx=>{
    await institutionById(tx,id);
    const where={ownerInstitutionId:null,published:true,reviewStatus:"APPROVED",deletedAt:null};
    if(p.search)where.OR=[{title:contains(p.search)},{publicId:contains(p.search)}];
    const [rows,total,records]=await Promise.all([
      tx.simulation.findMany({where,select:simulationSelect,skip:p.skip,take:p.take,orderBy:[{title:"asc"},{id:"asc"}]}),tx.simulation.count({where}),
      tx.institutionSimulation.findMany({where:{institutionId:id},select:{simulationId:true,createdAt:true}})]);
    const assignments=new Map(records.map(a=>[a.simulationId,a.createdAt]));
    // Catalog is solely for choosing published simulations; attempted counts live in the dossier.
    return paginate(rows.map(s=>({...s,assigned:assignments.has(s.id),assignedAt:assignments.get(s.id)??null})),total,p);
  });
}
async function listTeam(db,staff,id,query={}){
  guard(staff);const p=pageQuery(query);
  return readTx(db,async tx=>{
    await institutionById(tx,id);const where={institutionId:id};
    if(p.search)where.OR=[{name:contains(p.search)},{email:contains(p.search)}];
    const [rows,total]=await Promise.all([tx.institutionTeamMember.findMany({where,select:teamSelect,skip:p.skip,take:p.take,orderBy:[{isMaster:"desc"},{active:"desc"},{name:"asc"},{id:"asc"}]}),tx.institutionTeamMember.count({where})]);
    return paginate(rows,total,p);
  });
}

function textValue(value,field,max=120,required=false){
  if(value==null||value===""){if(required)throw fail("Informe "+field+".");return null;}
  if(typeof value!=="string"||/[<>\p{Cc}\p{Cf}]/u.test(value))throw fail("Confira "+field+".");
  const normalized=value.trim().replace(/\s+/g," ");
  if(!normalized){if(required)throw fail("Informe "+field+".");return null;}
  if(normalized.length<2||normalized.length>max)throw fail("Confira "+field+".");
  return normalized;
}
const cnpjValue=value=>{
  if(value==null||value==="")return null;
  if(typeof value!=="string"||! /^[\d.\/-\s]+$/.test(value))throw fail("Informe um CNPJ válido.");
  const digits=value.replace(/\D/g,"");
  if(digits.length!==14)throw fail("Informe um CNPJ de 14 dígitos.");
  return digits;
};
const phoneValue=value=>{
  if(value==null||value==="")return null;
  if(typeof value!=="string"||! /^[+().\s\d-]+$/.test(value))throw fail("Informe um telefone válido.");
  const phone=value.replace(/\D/g,"");
  if(phone.length<10||phone.length>15)throw fail("Informe um telefone válido.");
  return phone;
};
const emailValue=value=>{
  if(value==null||value==="")return null;
  if(typeof value!=="string")throw fail("Informe um e-mail válido.");
  const email=value.trim().toLowerCase();
  if(!email||email.length>254||! /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||/[\p{Cc}\p{Cf}]/u.test(email))throw fail("Informe um e-mail válido.");
  return email;
};
const boundedInt=(value,min,max,field)=>{
  if(value==null||value==="")return null;
  if(!Number.isSafeInteger(value)||value<min||value>max)throw fail("Confira "+field+".");
  return value;
};
function dateValue(value){
  if(value==null||value==="")return null;
  if(typeof value!=="string"||! /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value))throw fail("Informe uma data válida.");
  const date=new Date(value);const calendar=value.slice(0,10);const midnight=new Date(calendar+"T00:00:00.000Z");
  if(!Number.isFinite(+date)||!Number.isFinite(+midnight)||midnight.toISOString().slice(0,10)!==calendar||date.getUTCFullYear()<1900||date.getUTCFullYear()>2200)throw fail("Informe uma data válida.");
  return date;
}
function profilePatch(staff,previous,input){
  guard(staff);const body=pickInput(input,profileFields);const data={};
  for(const [field,validator] of Object.entries({
    cnpj:cnpjValue,city:v=>textValue(v,"a cidade"),phone:phoneValue,responsibleName:v=>textValue(v,"o responsável",180),
    seatLimit:v=>boundedInt(v,1,100000,"a previsão de alunos"),pricePerStudentCents:v=>boundedInt(v,0,100000000,"o valor por aluno"),
    planStartsAt:dateValue,planEndsAt:dateValue,
    billingCycle:v=>{if(v==null||v==="")return null;if(!["monthly","annual"].includes(v))throw fail("Modalidade inválida.");return v;},
    moduleIds:normalizeContractModules,
    planStatus:v=>{if(!PLAN_STATUSES.includes(v))throw fail("Status do plano inválido.");return v;}
  }))if(Object.hasOwn(body,field))data[field]=validator(body[field]);

  Object.assign(data,normalizePricingPatch(body)); const actualChanges=Object.keys(data).filter(key=>JSON.stringify(data[key])!==JSON.stringify(previous[key]));
  const changingTerms=planFields.some(key=>actualChanges.includes(key));
  if(hasStaffRole(staff,"SALES")&&changingTerms&&(!["NOT_CONFIGURED","PROPOSED"].includes(previous.planStatus)||!["NOT_CONFIGURED","PROPOSED"].includes(data.planStatus??previous.planStatus)))throw fail("Somente o administrador pode alterar contratos ativos, encerrados ou suspensos.",403);
  // SALES must not write ACTIVE, ENDED or SUSPENDED even when redundant.
  if(hasStaffRole(staff,"SALES")&&Object.hasOwn(data,"planStatus")&&!["NOT_CONFIGURED","PROPOSED"].includes(data.planStatus))throw fail("Somente o administrador pode registrar este status.",403);
  const next={...previous,...data};
  if(next.planStartsAt&&next.planEndsAt&&+new Date(next.planEndsAt)<=+new Date(next.planStartsAt))throw fail("A data final deve ser posterior à data inicial.");
  validatePricing(next,{requirePrice:next.planStatus==="ACTIVE"}); if(next.planStatus==="ACTIVE"&&(!next.billingCycle||!next.planStartsAt||!next.planEndsAt))throw fail("Preencha o valor, modalidade e vigência antes de registrar um contrato ativo.");
  return data;
}
async function updateProfile(db,staff,id,input){
  guard(staff);
  return writeTx(db,async tx=>{
    await institutionById(tx,id);
    const previous=await institutionProfileWithRenewal(tx,id,profileSelect)??emptyProfile(id);
    const data=profilePatch(staff,previous,input);
    // Existing form uses date-only controls. An unchanged calendar day must
    // preserve the exact (paid) timestamp rather than silently move midnight.
    for(const field of ["planStartsAt","planEndsAt"]){
      if(typeof input[field]==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(input[field])&&previous[field]&&new Date(previous[field]).toISOString().slice(0,10)===input[field])data[field]=previous[field];
    }
    const next={...previous,...data},now=new Date();
    const priorTrial=trialInfo(previous,now).status!=="NONE";
    const trialNotConverted=priorTrial&&["NOT_CONFIGURED","PROPOSED"].includes(previous.planStatus);
    const issuedAnnual=previous.billingCycle==="annual"&&previous.planStartsAt&&previous.planEndsAt&&["ACTIVE","ENDED","SUSPENDED"].includes(previous.planStatus);
    const annualTermChanged=issuedAnnual&&(next.billingCycle!==previous.billingCycle||
      +new Date(next.planStartsAt)!==+new Date(previous.planStartsAt)||+new Date(next.planEndsAt)!==+new Date(previous.planEndsAt)||
      ["NOT_CONFIGURED","PROPOSED"].includes(next.planStatus));
    if(next.planStatus==="ACTIVE"&&trialNotConverted||annualTermChanged)throw fail("Use a aba Renovações. A nova vigência só pode ser liberada após a conciliação do pagamento.",409);
    const profile=await tx.institutionProfile.upsert({where:{institutionId:id},create:{institutionId:id,...data},update:data,select:profileSelect});
    await audit(tx,staff,"UPDATE_INSTITUTION_PROFILE","INSTITUTION",id,{fields:Object.keys(data),previousPlanStatus:previous.planStatus,planStatus:profile.planStatus});
    return {profile};
  });
}
const teamFields=["name","email","phone","role","active"];
function teamPatch(input,create=false){
  const body=pickInput(input,teamFields);const data={};
  if(create||Object.hasOwn(body,"name"))data.name=textValue(body.name,"o nome",180,true);
  if(Object.hasOwn(body,"email"))data.email=emailValue(body.email);
  if(Object.hasOwn(body,"phone"))data.phone=phoneValue(body.phone);
  if(create||Object.hasOwn(body,"role")){
    if(!TEAM_ROLES.includes(body.role))throw fail("Função inválida.");
    data.role=body.role;
  }
  if(Object.hasOwn(body,"active")){if(typeof body.active!=="boolean")throw fail("Estado inválido.");data.active=body.active;}
  return data;
}
async function duplicateTeamEmail(tx,id,email,exceptId){
  if(email&&await tx.institutionTeamMember.findFirst({where:{institutionId:id,email:{equals:email,mode:"insensitive"},...(exceptId?{id:{not:exceptId}}:{})},select:{id:true}}))throw fail("Já existe um contato com este e-mail nesta instituição.",409);
}
async function createTeamMember(db,staff,id,input){
  guard(staff);const data=teamPatch(input,true);
  if(data.role==="ADMIN")throw fail("O master institucional é criado automaticamente com a instituição. Cadastre o gestor ou professor.",400);
  return writeTx(db,async tx=>{
    await institutionById(tx,id);await duplicateTeamEmail(tx,id,data.email);
    const item=await tx.institutionTeamMember.create({data:{...data,institutionId:id},select:teamSelect});
    await audit(tx,staff,"CREATE_INSTITUTION_TEAM_MEMBER","INSTITUTION_TEAM_MEMBER",item.id,{institutionId:id,role:item.role});
    return {item};
  });
}
async function updateTeamMember(db,staff,id,memberId,input){
  guard(staff);idValue(memberId);const data=teamPatch(input,false);
  return writeTx(db,async tx=>{
    await institutionById(tx,id);
    const old=await tx.institutionTeamMember.findFirst({where:{id:memberId,institutionId:id},select:{id:true,role:true,jobTitle:true,email:true,phone:true,active:true,isMaster:true}});
    if(!old)throw fail("Contato institucional não encontrado.",404);
    if(old.isMaster){
      if(!hasStaffRole(staff,"ADMIN"))throw fail("Somente o administrador da Vestibule pode alterar o cadastro master.",403);
      if(data.role&&data.role!=="ADMIN"||data.active===false)throw fail("O master institucional não pode ser desativado ou mudar de função.",403);
    }else if(data.role==="ADMIN"&&old.role!=="ADMIN")throw fail("A função master é reservada ao cadastro da instituição.",403);
    if(Object.hasOwn(data,"phone"))await require("./PhoneVerificationService").preventDirectChange(tx,"INSTITUTION_MEMBER",memberId,old.phone,data.phone);
    await duplicateTeamEmail(tx,id,data.email,memberId);
    const changedEmail=Object.hasOwn(data,"email")&&data.email!==old.email;
    const changedAccess=changedEmail||(Object.hasOwn(data,"role")&&data.role!==old.role)||(Object.hasOwn(data,"active")&&data.active!==old.active);
    const item=await tx.institutionTeamMember.update({where:{id:memberId,institutionId:id},data:{...data,...(changedEmail?{passwordHash:null}:{}),...(data.role&&data.role!==old.role?{jobTitle:data.role==="TEACHER"?"TEACHER":null}:{}),...(data.role&&data.role!=="TEACHER"?{subjects:[]}:{})},select:teamSelect});
    if(changedAccess)await tx.institutionSession.deleteMany({where:{memberId}});
    await audit(tx,staff,"UPDATE_INSTITUTION_TEAM_MEMBER","INSTITUTION_TEAM_MEMBER",memberId,{institutionId:id,fields:Object.keys(data)});
    return {item};
  });
}
async function assignSimulation(db,staff,id,input){
  guard(staff);const body=pickInput(input,["simulationId"]);const simulationId=idValue(body.simulationId);
  return writeTx(db,async tx=>{
    await institutionById(tx,id);
    const simulation=await tx.simulation.findFirst({where:{id:simulationId,ownerInstitutionId:null,published:true,reviewStatus:"APPROVED",deletedAt:null},select:simulationSelect});
    if(!simulation)throw fail("Simulado publicado não encontrado.",404);
    const where={institutionId_simulationId:{institutionId:id,simulationId}};
    let association=await tx.institutionSimulation.findUnique({where,select:{createdAt:true}});
    if(!association){
      association=await tx.institutionSimulation.create({data:{institutionId:id,simulationId},select:{createdAt:true}});
      await audit(tx,staff,"ASSIGN_INSTITUTION_SIMULATION","INSTITUTION",id,{simulationId});
    }
    // No attempt/entitlement is created and no shared simulation is mutated.
    return {item:{...simulation,assigned:true,assignedAt:association.createdAt}};
  });
}
async function unassignSimulation(db,staff,id,simulationId){
  guard(staff);idValue(simulationId);
  return writeTx(db,async tx=>{
    await institutionById(tx,id);
    const result=await tx.institutionSimulation.deleteMany({where:{institutionId:id,simulationId}});
    if(result.count)await audit(tx,staff,"UNASSIGN_INSTITUTION_SIMULATION","INSTITUTION",id,{simulationId});
    return {unassigned:result.count>0};
  });
}
module.exports={getDetail,listStudents,setStudentStatus,listSimulations,listCatalog,listTeam,updateProfile,createTeamMember,updateTeamMember,assignSimulation,unassignSimulation,profilePatch,pageQuery,institutionAttemptStats};
