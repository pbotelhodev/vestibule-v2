const {reopenAssignedTickets}=require("./supportAssignment");
const {normalizeInstitutionSlug,allocateInstitutionSlug}=require("./institutionSlug");
const {normalizeContractModules}=require("./institutionContract");
const {requestInstitutionWithin}=require("./InstitutionMembershipService");
const {reasonText}=require("./accountStatusReasons");
const bcrypt=require("bcrypt");
const {rolesOf,hasStaffRole,operationRole}=require("./staffRoles");
const staffRoles=["ADMIN","SALES","AFFILIATE","CONTENT"];
const collaboratorsRoles=staffRoles.filter(r=>r!=="ADMIN");
const earnsCommission=roles=>roles.includes("AFFILIATE");
const normalizeRoleInput=body=>{
  const raw=Object.hasOwn(body,"roles")?body.roles:[body.role];
  if(!Array.isArray(raw)||raw.length<1||raw.length>3||raw.some(r=>!collaboratorsRoles.includes(r)))throw fail("Selecione uma ou mais funções válidas.");
  if(Object.hasOwn(body,"roles")&&Object.hasOwn(body,"role")&&!raw.includes(body.role))throw fail("Funções conflitantes.");
  return collaboratorsRoles.filter(r=>raw.includes(r));
};
const fail=(msg,status=400)=>Object.assign(new Error(msg),{status});
const userSelect={id:true,name:true,email:true,nickname:true,phone:true,status:true,statusReason:true,role:true,studentType:true,institutionCode:true,planActive:true,planExpiresAt:true,createdAt:true,lastLoginAt:true};
const collaboratorSelect={studentId:true,role:true,roles:true,active:true,username:true,promoCode:true,commissionBps:true,removedAt:true,createdAt:true,student:{select:{id:true,name:true,email:true,status:true,passwordHash:true,googleId:true}},linkedStudentId:true,linkedStudent:{select:{id:true,name:true,email:true,status:true}}};
const isDirectStudentIdentity=student=>Boolean(student&&student.email&&!student.email.toLowerCase().endsWith("@staff.vestibule.invalid")&&(student.passwordHash||student.googleId));
const publicCollaborator=item=>{
  if(!item?.student)return item;
  const {passwordHash,googleId,...student}=item.student;
  return {...item,student,directStudentIdentity:isDirectStudentIdentity(item.student)};
};
const pickInput=(body,allowed)=>{
  if(!body || typeof body!=="object" || Array.isArray(body) || Object.keys(body).some(k=>!allowed.includes(k))) throw fail("Dados inválidos.");
  return body;
};
function pagination(query={}){
  const integer=(v,def,max)=>v==null || v===""?def:/^\d+$/.test(String(v)) && Number(v)>0 && Number(v)<=max?Number(v):null;
  const page=integer(query.page,1,1000000),pageSize=integer(query.pageSize,20,100);
  if(!page || !pageSize)throw fail("Paginação inválida.");
  const search=typeof query.search==="string"?query.search.trim().slice(0,100):"";
  return {page,pageSize,skip:(page-1)*pageSize,take:pageSize,search};
}
const searchWhere=(search,fields)=>search?{OR:fields.map(field=>({[field]:{contains:search,mode:"insensitive"}}))}:{};
const list=async(model,where,select,p)=>{
  const [items,total]=await Promise.all([model.findMany({where,select,skip:p.skip,take:p.take,orderBy:{createdAt:"desc"}}),model.count({where})]);
  return {items,total,page:p.page,pageSize:p.pageSize};
};
const audit=(tx,actor,action,targetType,targetId,details)=>tx.staffAudit.create({data:{actorStudentId:actor,action,targetType,targetId,details:JSON.parse(JSON.stringify(details))}});
const transact=async(db,fn)=>{
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(e){if(e.code==="P2002")throw fail("Já existe um registro com estes dados.",409);
    if(e.code==="P2034")throw fail("Alteração concorrente. Tente novamente.",409);throw e;}
};
const validEmail=value=>{
  const email=typeof value==="string"?value.trim().toLowerCase():"";
  if(email.length>254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw fail("Informe um e-mail válido.");
  return email;
};
const nameValue=value=>{
  const name=typeof value==="string"?value.trim().replace(/\s+/g," "):"";
  if(name.length<2||name.length>180||/[<>\p{Cc}]/u.test(name))throw fail("Informe um nome válido.");
  return name;
};
const usernameValue=value=>{
  const username=typeof value==="string"?value.trim().toLowerCase():"";
  if(!/^[a-z0-9_.-]{3,64}$/.test(username))throw fail("Usuário inválido. Use 3 a 64 letras, números, pontos, traços ou sublinhados.");
  return username;
};
function commissionValue(value){
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0||value>10000)throw fail("A comissão deve estar entre 0 e 100%.");
  return value;
}
function customPromoCode(value){
  if(typeof value!=="string")throw fail("Código de cupom inválido.");
  const code=value.trim().toUpperCase();
  if(!/^[A-Z0-9_-]{1,64}$/.test(code))throw fail("Código de cupom inválido.");
  return code;
}
function commissionSuffix(bps){
  const whole=Math.floor(bps/100), fractional=String(bps%100).padStart(2,"0").replace(/0+$/,"");
  return fractional?whole+"P"+fractional:String(whole);
}
function collisionSuffix(index){
  let value=index,out="";
  while(value>0){value--;out=String.fromCharCode(65+value%26)+out;value=Math.floor(value/26);}
  return out;
}
async function availablePromoCode(tx,rawCode,username,bps,studentId){
  const canUse=async code=>{
    const owner=await tx.staffAccess.findUnique({where:{promoCode:code},select:{studentId:true}});
    return !owner||owner.studentId===studentId;
  };
  if(rawCode!=null&&!(typeof rawCode==="string"&&rawCode.trim()==="")){
    const code=customPromoCode(rawCode);
    if(!await canUse(code))throw fail("Código já utilizado. Escolha outro ou deixe em branco para gerar automaticamente.",409);
    return code;
  }
  if(!username)throw fail("Defina um usuário antes de gerar o cupom.");
  const base=username.toUpperCase().replace(/[^A-Z0-9]/g,"")||"COLAB";
  const suffix=commissionSuffix(bps);
  for(let index=0;index<=702;index++){
    const extra=collisionSuffix(index);
    const candidate=base.slice(0,64-extra.length-suffix.length)+extra+suffix;
    if(await canUse(candidate))return candidate;
  }
  throw fail("Não foi possível gerar um cupom único. Informe um código personalizado.",409);
}
const nicknameValue=value=>{
  if(value==null||value==="")return null;
  if(typeof value!=="string"||value.length>60||/[@\p{Cc}\p{Cf}]/u.test(value))throw fail("Informe um apelido válido.");
  return value.trim().replace(/\s+/g," ")||null;
};
const phoneValue=value=>{
  if(value==null||value==="")return null;
  if(typeof value!=="string"||!/^[()+.\s\d-]+$/.test(value))throw fail("Informe um telefone válido.");
  const phone=value.replace(/\D/g,"");
  if(phone.length<10||phone.length>15)throw fail("Informe um telefone válido.");
  return phone;
};
async function passwordValue(value){
  if(typeof value!=="string"||value.length<8||Buffer.byteLength(value,"utf8")>72)throw fail("Informe uma senha com pelo menos 8 caracteres e no máximo 72 bytes.");
  return bcrypt.hash(value,12);
}
function statusReasonValue(value,status){
  if(value==null||value==="")return null;
  if(typeof value!=="string"||!reasonText(status,value))throw fail("Selecione um motivo válido para o status informado.");
  return value;
}
function statusValue(value){
  if(!["ACTIVE","PENDING","SUSPENDED"].includes(value))throw fail("Status inválido.");
  return value;
}
function entitlementFields(body,user){
  if(!Object.hasOwn(body,"planActive")&&!Object.hasOwn(body,"planExpiresAt"))return {};
  const plan=body.planActive??user.planActive;
  if(!["FREE","PRO","PREMIUM"].includes(plan))throw fail("Plano inválido.");
  const expires=Object.hasOwn(body,"planExpiresAt")?body.planExpiresAt:user.planExpiresAt;
  if(Object.hasOwn(body,"planExpiresAt")&&expires!==null&&
      (typeof expires!=="string"||!/^\d{4}-\d\d-\d\dT/.test(expires)||!Number.isFinite(+new Date(expires))))throw fail("Validade inválida.");
  if(plan==="FREE"&&Object.hasOwn(body,"planExpiresAt")&&expires!==null)throw fail("O plano Free não tem validade de assinatura.");
  const planExpiresAt=plan==="FREE"?null:expires===null?null:new Date(expires);
  return {planActive:plan,planExpiresAt,...(plan!==user.planActive||String(planExpiresAt)!==String(user.planExpiresAt)?{planStartedAt:null,planPaidCents:null}:{})};
}
function profileFields(body){
  const data={};
  if(Object.hasOwn(body,"name"))data.name=nameValue(body.name);
  if(Object.hasOwn(body,"email"))data.email=validEmail(body.email);
  if(Object.hasOwn(body,"nickname"))data.nickname=nicknameValue(body.nickname);
  if(Object.hasOwn(body,"phone"))data.phone=phoneValue(body.phone);
  return data;
}
// Staff identities without student credentials are not student accounts, even with a contact e-mail.
const actualStudentWhere={role:"STUDENT",status:{not:"DELETED"},deletedAt:null,AND:[{NOT:{email:{endsWith:"@staff.vestibule.invalid"}}},{OR:[{passwordHash:{not:null}},{googleId:{not:null}},{staffAccess:{is:null}}]}]};
async function distinctStudentCount(db){
 const [row]=await db.$queryRaw`SELECT count(DISTINCT lower(s."email"))::int AS total
  FROM "Student" s
  WHERE s."role"::text='STUDENT' AND s."status"::text<>'DELETED' AND s."deletedAt" IS NULL
   AND lower(s."email") NOT LIKE '%@staff.vestibule.invalid'
   AND (s."passwordHash" IS NOT NULL OR s."googleId" IS NOT NULL OR NOT EXISTS(SELECT 1 FROM "StaffAccess" a WHERE a."studentId"=s."id"))`;
 return row?.total||0;
}
async function overview(db,staff){
  const roles=rolesOf(staff), role=operationRole(staff);
  if(!role||!roles.length)throw fail("Acesso não autorizado.",403);
  // Use the same subject and available-queue scope as the staff support list.
  // Commercial users must not infer how many tickets other colleagues handle.
  const institutionWhere={role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null};
  const supportSubject={subject:{is:{OR:[actualStudentWhere,{role:"INSTITUTION"}]}}};
  const platformSimulations={ownerInstitutionId:null,deletedAt:null};
  if(hasStaffRole(staff,"ADMIN")){
    const [users,institutions,leads,simulations,published,institutionSimulations,attempts,collaborators,sales,affiliates,content,openSupport,affiliateApplications,advertiserApplications]=await Promise.all([
      distinctStudentCount(db),db.student.count({where:institutionWhere}),db.enterpriseLead.count({where:{archivedAt:null}}),
      db.simulation.count({where:platformSimulations}),db.simulation.count({where:{...platformSimulations,published:true,reviewStatus:"APPROVED"}}),
      db.simulation.count({where:{deletedAt:null,ownerInstitutionId:{not:null},ownerInstitution:{is:institutionWhere}}}),
      db.attempt.count({where:{deletedAt:null}}),
      db.staffAccess.count({where:{removedAt:null}}),db.staffAccess.count({where:{roles:{has:"SALES"},removedAt:null}}),db.staffAccess.count({where:{roles:{has:"AFFILIATE"},removedAt:null}}),db.staffAccess.count({where:{roles:{has:"CONTENT"},removedAt:null}}),
      db.supportTicket.count({where:{...supportSubject,status:{in:["OPEN","IN_PROGRESS"]}}}),
      db.affiliateApplication.count({where:{status:"PENDING"}}),db.advertiserCampaign.count({where:{status:"PENDING"}})
    ]);
    return {role,roles,totals:{users,institutions,leads,simulations,published,institutionSimulations,attempts,collaborators,sales,affiliates,content,openSupport,affiliateApplications,advertiserApplications}};
  }
  const result={role,roles};
  const totals={};
  if(earnsCommission(roles)){
    result.code=staff.promoCode??null;
    result.commissionBps=staff.commissionBps??0;
  }
  if(hasStaffRole(staff,"SALES")){
    if(typeof staff.studentId!=="string"||!staff.studentId)throw fail("Identidade do responsável não informada.",403);
    const available={status:"OPEN",assigneeId:null,OR:[{refundRequest:{is:null}},{refundRequest:{is:{status:"REQUESTED"}}}]};
    const own={status:"IN_PROGRESS",assigneeId:staff.studentId};
    const [institutions,leads,users,openSupport]=await Promise.all([
      db.student.count({where:institutionWhere}),db.enterpriseLead.count({where:{archivedAt:null}}),distinctStudentCount(db),
      db.supportTicket.count({where:{...supportSubject,OR:[available,own]}})
    ]);
    Object.assign(totals,{institutions,leads,users,openSupport});
  }
  if(hasStaffRole(staff,"CONTENT")){
    const [simulations,published]=await Promise.all([db.simulation.count({where:platformSimulations}),db.simulation.count({where:{...platformSimulations,published:true,reviewStatus:"APPROVED"}})]);
    Object.assign(totals,{simulations,published});
  }
  if(Object.keys(totals).length)result.totals=totals;
  return result;
}
async function groupedUsers(db,p){
  // Paginate identities, not environments. Search any profile, then return all
  // profiles for the selected identities; editing remains explicitly per profile.
  const [page]=await db.$queryRaw`
    WITH matches AS (
      SELECT lower(s."email") AS email, max(s."createdAt") AS latest
      FROM "Student" s
      WHERE s."role"::text='STUDENT' AND s."status"::text<>'DELETED' AND s."deletedAt" IS NULL
        AND lower(s."email") NOT LIKE '%@staff.vestibule.invalid'
        AND (s."passwordHash" IS NOT NULL OR s."googleId" IS NOT NULL OR NOT EXISTS(SELECT 1 FROM "StaffAccess" a WHERE a."studentId"=s."id"))
        AND (${p.search}='' OR strpos(lower(s."name"),lower(${p.search}))>0 OR strpos(lower(s."email"),lower(${p.search}))>0
          OR strpos(lower(coalesce(s."nickname",'')),lower(${p.search}))>0 OR strpos(lower(coalesce(s."phone",'')),lower(${p.search}))>0)
      GROUP BY lower(s."email")
    ), selected AS (SELECT email,latest FROM matches ORDER BY latest DESC,email ASC OFFSET ${p.skip} LIMIT ${p.take})
    SELECT (SELECT count(*)::int FROM matches) AS total,coalesce((SELECT jsonb_agg(email ORDER BY latest DESC,email ASC) FROM selected),'[]'::jsonb) AS emails
  `;
  const emails=page?.emails||[];
  const profiles=emails.length?await db.student.findMany({where:{...actualStudentWhere,OR:emails.map(email=>({email:{equals:email,mode:"insensitive"}}))},select:{...userSelect,accountScope:true},orderBy:{createdAt:"asc"}}):[];
  const grouped=new Map(emails.map(email=>[email,[]]));
  for(const profile of profiles)grouped.get(profile.email.toLowerCase())?.push(profile);
  return {items:emails.flatMap(email=>{const environments=grouped.get(email);if(!environments.length)return [];const main=environments.find(row=>row.accountScope==="PERSONAL")||environments[0];return [{...main,profiles:environments,createdAt:environments[0].createdAt}];}),total:page?.total||0,page:p.page,pageSize:p.pageSize};
}
const users=(db,query)=>{const p=pagination(query);return String(query?.grouped)==="1"?groupedUsers(db,p):list(db.student,{...actualStudentWhere,...searchWhere(p.search,["name","email","nickname","phone"])},userSelect,p);};
async function createUser(db,actor,input,actorRole="ADMIN"){
  if(!["ADMIN","SALES"].includes(actorRole))throw fail("Acesso não autorizado.",403);
  const body=pickInput(input,["name","email","nickname","phone","password","status","statusReason","planActive","planExpiresAt","institutionCode"]);
  if(actorRole==="SALES"&&(Object.hasOwn(body,"statusReason")||(Object.hasOwn(body,"planActive")&&body.planActive!=="FREE")||(Object.hasOwn(body,"status")&&body.status!=="ACTIVE")||(Object.hasOwn(body,"planExpiresAt")&&body.planExpiresAt!==null)))throw fail("Comercial só pode cadastrar estudantes Free ativos.",403);
  const fields=profileFields(body);
  const data={...fields,name:nameValue(body.name),email:validEmail(body.email),role:"STUDENT",status:statusValue(body.status??"ACTIVE"),...entitlementFields(body,{planActive:"FREE",planExpiresAt:null}),...(actorRole==="SALES"?{status:"ACTIVE",planActive:"FREE",planExpiresAt:null}:{})};
  if(data.email.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
  if(Object.hasOwn(body,"statusReason")&&data.status!=="ACTIVE")data.statusReason=statusReasonValue(body.statusReason,data.status);
  data.passwordHash=await passwordValue(body.password);
  return transact(db,async tx=>{
    const school=typeof body.institutionCode==="string"&&body.institutionCode.trim()?await require("./InstitutionMembershipService").lookupInstitution(tx,body.institutionCode):null;
    data.accountScope=school?"SCHOOL:"+school.id:"PERSONAL";
    const item=await tx.student.create({data,select:userSelect});
    if(school)await requestInstitutionWithin(tx,item.id,school.institutionCode);
    await audit(tx,actor,"CREATE_USER","STUDENT",item.id,{status:item.status,planActive:item.planActive,planExpiresAt:item.planExpiresAt});
    return item;
  });
}
async function updateUser(db,actor,id,input,actorRole="ADMIN"){
  if(!["ADMIN","SALES"].includes(actorRole))throw fail("Acesso não autorizado.",403);
  const body=pickInput(input,["name","email","nickname","phone","status","statusReason","planActive","planExpiresAt"]);
  if(actorRole==="SALES"&&Object.keys(body).some(k=>!["name","nickname","phone"].includes(k)))throw fail("Comercial só pode alterar nome, apelido e telefone. Para alterar login ou assinatura, acione a administração.",403);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  if(actor===id&&Object.hasOwn(body,"status")&&body.status!=="ACTIVE")throw fail("Não é permitido suspender sua própria conta administrativa.",403);
  return transact(db,async tx=>{
    const user=await tx.student.findFirst({where:{...actualStudentWhere,id},select:userSelect});
    if(!user||user.role!=="STUDENT")throw fail("Estudante não encontrado.",404);
    const staff=await tx.staffAccess.findUnique({where:{studentId:id},select:{studentId:true}});
    if(actorRole==="SALES"&&staff)throw fail("Conta vinculada a colaborador: somente a administração pode alterar.",403);
    const data={...profileFields(body),...entitlementFields(body,user)};
    if(Object.hasOwn(data,"phone"))await require("./PhoneVerificationService").preventDirectChange(tx,"STUDENT",id,user.phone,data.phone);
    if(Object.hasOwn(data,"email")){
      if(data.email.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
      if(data.email!==user.email){data.emailVerifiedAt=null;}
    }
    if(Object.hasOwn(body,"status")){
      data.status=statusValue(body.status);
      if(staff&&data.status!=="ACTIVE")throw fail("Colaborador protegido: gerencie o acesso pela área de colaboradores.",403);
    }
    if(data.status==="ACTIVE")data.statusReason=null;
    else if(Object.hasOwn(body,"statusReason")){
      if(!["PENDING","SUSPENDED"].includes(data.status??user.status))throw fail("O motivo só pode ser informado para conta pendente ou suspensa.");
      data.statusReason=statusReasonValue(body.statusReason,data.status??user.status);
    }else if(data.status&&data.status!==user.status)data.statusReason=null;
    const item=await tx.student.update({where:{id},data,select:userSelect});
    if((data.status&&data.status!=="ACTIVE")||(data.email&&data.email!==user.email)){
      await tx.studentSession.deleteMany({where:{studentId:id}});
    }
    await audit(tx,actor,"UPDATE_USER","STUDENT",id,{
      fields:Object.keys(body),
      before:{status:user.status,planActive:user.planActive,planExpiresAt:user.planExpiresAt},
      after:{status:item.status,planActive:item.planActive,planExpiresAt:item.planExpiresAt}
    });
    return item;
  });
}
const leadSelect={id:true,institutionName:true,city:true,cnpj:true,address:true,studentCount:true,representativeName:true,role:true,email:true,institutionEmail:true,whatsapp:true,moduleIds:true,billingCycle:true,pricePerStudentCents:true,monthlyTotalCents:true,annualDiscountPercent:true,totalCents:true,status:true,archivedAt:true,convertedInstitutionId:true,convertedInstitution:{select:{status:true}},createdAt:true};
async function institutions(db,query){
  const p=pagination(query);
  if(query.leadArchive!=null&&!["active","archived"].includes(query.leadArchive))throw fail("Filtro de solicitações inválido.");
  const [accounts,leads]=await Promise.all([list(db.student,{role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null,...searchWhere(p.search,["name","email","institutionCode"])},userSelect,p),list(db.enterpriseLead,{...searchWhere(p.search,["institutionName","email","institutionEmail","representativeName","city"]),archivedAt:query.leadArchive==="archived"?{not:null}:null},leadSelect,p)]);
  const pending=leads.items.length?await db.institutionChangeRequest.findMany({where:{resourceId:{in:leads.items.map(x=>x.id)},status:"PENDING",action:{in:["UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"]}},select:{resourceId:true,action:true}}):[];
  const byLead=new Map(pending.map(x=>[x.resourceId,x.action]));
  return {...accounts,leads:leads.items.map(x=>({...x,pendingAction:byLead.get(x.id)||null})),leadsTotal:leads.total};
}
// Registration normalizes optional institution profile fields identically to the detail editor.
function optionalInstitutionText(value,field,max=120){
  if(value==null||value==="")return null;
  if(typeof value!=="string"||/[<>\p{Cc}\p{Cf}]/u.test(value))throw fail("Confira "+field+".");
  const normalized=value.trim().replace(/\s+/g," ");
  if(!normalized)return null;
  if(normalized.length<2||normalized.length>max)throw fail("Confira "+field+".");
  return normalized;
}
function institutionCnpjValue(value){
  if(value==null||value==="")return null;
  if(typeof value!=="string"||! /^[\d.\/-\s]+$/.test(value))throw fail("Informe um CNPJ válido.");
  const digits=value.replace(/\D/g,"");
  if(digits.length!==14)throw fail("Informe um CNPJ de 14 dígitos.");
  return digits;
}
async function createInstitution(db,actor,input){
  const body=pickInput(input,["name","email","institutionCode","pricePerStudentCents","billingCycle","seatLimit","moduleIds","cnpj","city","responsibleName","phone"]);
  const name=nameValue(body.name), email=validEmail(body.email);
  const price=body.pricePerStudentCents??null;
  const billingCycle=body.billingCycle??null,seatLimit=body.seatLimit??null;
  const moduleIds=body.moduleIds===undefined?undefined:normalizeContractModules(body.moduleIds);
  if(billingCycle!==null&&!["monthly","annual"].includes(billingCycle))throw fail("Escolha um contrato mensal ou anual.");
  if(seatLimit!==null&&(!Number.isSafeInteger(seatLimit)||seatLimit<1||seatLimit>100000))throw fail("Informe uma quantidade de alunos entre 1 e 100.000.");
  if(price!==null&&(!Number.isSafeInteger(price)||price<0||price>100000000))throw fail("Informe um valor por aluno válido em centavos.");
  const contact={cnpj:institutionCnpjValue(body.cnpj),city:optionalInstitutionText(body.city,"a cidade"),responsibleName:optionalInstitutionText(body.responsibleName,"o responsável",180),phone:phoneValue(body.phone)};
  const contactData=Object.fromEntries(Object.entries(contact).filter(([,value])=>value!==null));
  return transact(db,async tx=>{
    const institutionCode=await allocateInstitutionSlug(tx,name,body.institutionCode);
    const item=await tx.student.create({data:{name,email,accountScope:"NON_STUDENT",role:"INSTITUTION",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode,
      institutionTeam:{create:{name:"Conta master",email,role:"ADMIN",isMaster:true,active:true}}},select:userSelect});
    const contractData={...(price!==null?{pricePerStudentCents:price}:{}),...(billingCycle!==null?{billingCycle}:{}),...(seatLimit!==null?{seatLimit}:{}),...(moduleIds!==undefined?{moduleIds}:{})};
    if(Object.keys(contractData).length||Object.keys(contactData).length)await tx.institutionProfile.create({data:{institutionId:item.id,...contactData,...contractData,planStatus:Object.keys(contractData).length?"PROPOSED":"NOT_CONFIGURED"}});
    await audit(tx,actor,"CREATE_INSTITUTION","INSTITUTION",item.id,{institutionCode,...contractData,...(Object.keys(contactData).length?{contactFields:Object.keys(contactData)}:{})});return item;
  });
}
async function updateInstitution(db,actor,id,input){
  const body=pickInput(input,["name","email","institutionCode","status"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  const data={};
  if(Object.hasOwn(body,"name"))data.name=nameValue(body.name);
  if(Object.hasOwn(body,"email"))data.email=validEmail(body.email);
  if(Object.hasOwn(body,"status"))data.status=statusValue(body.status);

  return transact(db,async tx=>{
    const current=await tx.student.findUnique({where:{id},select:userSelect});
    if(!current||current.role!=="INSTITUTION"||current.status==="DELETED")throw fail("Instituição não encontrada ou na lixeira.",404);
    if(Object.hasOwn(body,"institutionCode")){
      data.institutionCode=typeof body.institutionCode==="string"&&body.institutionCode.trim()===current.institutionCode?current.institutionCode:body.institutionCode?normalizeInstitutionSlug(body.institutionCode):await allocateInstitutionSlug(tx,data.name||current.name);
    }
    let migratedStudents=0;
    if(data.institutionCode&&data.institutionCode!==current.institutionCode){
      const previousCode=current.institutionCode;
      if(previousCode&&await tx.student.count({where:{role:"INSTITUTION",institutionCode:{equals:previousCode,mode:"insensitive"}}})!==1)throw fail("Código atual ambíguo. Regularize o cadastro antes de alterar.",409);
      if(await tx.student.findFirst({where:{id:{not:id},role:"INSTITUTION",institutionCode:{equals:data.institutionCode,mode:"insensitive"}},select:{id:true}}))throw fail("Código já utilizado.",409);
      if(previousCode?.toLowerCase()!==data.institutionCode&&await tx.student.findFirst({where:{role:"STUDENT",institutionCode:{equals:data.institutionCode,mode:"insensitive"}},select:{id:true}}))throw fail("Código já utilizado por vínculos existentes.",409);
      // The school ID is stable: only replace the denormalized code on students.
      // Memberships, attempts, invoices, resources, account IDs and plan data are untouched.
      if(previousCode)migratedStudents=(await tx.student.updateMany({where:{role:"STUDENT",institutionCode:{equals:previousCode,mode:"insensitive"}},data:{institutionCode:data.institutionCode}})).count;
    }
    const item=await tx.student.update({where:{id},data,select:userSelect});
    if((data.status&&data.status!==current.status)||(data.institutionCode&&data.institutionCode!==current.institutionCode))await tx.institutionSession.deleteMany({where:{member:{institutionId:id}}});
    await audit(tx,actor,"UPDATE_INSTITUTION","INSTITUTION",id,{fields:Object.keys(body),status:item.status,institutionCode:item.institutionCode,...(data.institutionCode&&data.institutionCode!==current.institutionCode?{previousInstitutionCode:current.institutionCode,migratedStudents}:{})});
    return item;
  });
}
async function updateLead(db,actor,id,input){
  const body=pickInput(input,["status"]);
  if(!["PENDING_CONTACT","CONTACTED"].includes(body.status))throw fail("Escolha Pendente ou Contatada. O encerramento ocorre automaticamente ao cadastrar ou excluir.");
  return transact(db,async tx=>{
    const prev=await tx.enterpriseLead.findUnique({where:{id},select:{status:true,archivedAt:true,convertedInstitutionId:true}});
    if(!prev)throw fail("Solicitação não encontrada.",404);
    if(prev.archivedAt||prev.convertedInstitutionId)throw fail("Esta solicitação já foi encerrada.",409);
    const item=await tx.enterpriseLead.update({where:{id},data:{status:body.status},select:leadSelect});
    await audit(tx,actor,"UPDATE_LEAD","ENTERPRISE_LEAD",id,{before:prev.status,after:item.status});return item;
  });
}
async function contactedLead(tx,id){
  const lead=await tx.enterpriseLead.findUnique({where:{id},select:leadSelect});
  if(!lead)throw fail("Solicitação comercial não encontrada.",404);
  if(lead.status!=="CONTACTED"||lead.archivedAt||lead.convertedInstitutionId)throw fail("A solicitação precisa estar contatada e disponível.",409);
  return lead;
}
async function convertLead(db,actor,id,input){
  const body=pickInput(input,["name","email","institutionCode","pricePerStudentCents","billingCycle","seatLimit","moduleIds","cnpj","city","responsibleName","phone"]);
  return transact(db,async tx=>{
    const lead=await contactedLead(tx,id);
    // Annual public proposals already contain a discount; the negotiated monthly
    // equivalent must not be discounted twice when creating the actual contract.
    const netMonthly=lead.billingCycle==="annual"?Math.round(lead.totalCents/(12*lead.studentCount)):lead.pricePerStudentCents;
    const data={name:lead.institutionName,email:lead.institutionEmail||lead.email,cnpj:lead.cnpj,city:lead.city,responsibleName:lead.representativeName,phone:lead.whatsapp,seatLimit:lead.studentCount,billingCycle:lead.billingCycle,pricePerStudentCents:netMonthly,moduleIds:lead.moduleIds,...body};
    if(data.pricePerStudentCents==null||data.seatLimit==null||!["monthly","annual"].includes(data.billingCycle))throw fail("Informe o valor mensal por aluno, a previsão de alunos e a modalidade contratada.");
    const role=String(lead.role||"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
    const delegated=role.startsWith("supervisor")?"SUPERVISOR":role.startsWith("coordenador")?"COORDINATOR":null;
    const namedNonDirector=delegated||["professor","secretaria","outro"].some(prefix=>role.startsWith(prefix));
    if(namedNonDirector&&(!(body.email||lead.institutionEmail)||String(data.email).trim().toLowerCase()===lead.email.toLowerCase()))throw fail("Informe o e-mail confirmado da conta master, diferente do representante.",400);
    const institution=await createInstitution({$transaction:fn=>fn(tx)},actor,data);
    if(lead.address)await tx.institutionProfile.update({where:{institutionId:institution.id},data:{address:lead.address}});
    if(delegated)await tx.institutionTeamMember.create({data:{institutionId:institution.id,name:lead.representativeName,email:lead.email,phone:lead.whatsapp,role:"MANAGER",jobTitle:delegated,isMaster:false,active:false}});
    const updated=await tx.enterpriseLead.updateMany({where:{id,status:"CONTACTED",archivedAt:null,convertedInstitutionId:null},data:{status:"CLOSED",convertedInstitutionId:institution.id}});
    if(updated.count!==1)throw fail("Solicitação alterada. Atualize e tente novamente.",409);
    await audit(tx,actor,"CONVERT_LEAD","ENTERPRISE_LEAD",id,{institutionId:institution.id});
    return institution;
  });
}
async function archiveLead(db,actor,id){
  return transact(db,async tx=>{
    await contactedLead(tx,id);
    const result=await tx.enterpriseLead.updateMany({where:{id,status:"CONTACTED",archivedAt:null,convertedInstitutionId:null},data:{status:"CLOSED",archivedAt:new Date()}});
    if(result.count!==1)throw fail("Solicitação alterada. Atualize e tente novamente.",409);
    await audit(tx,actor,"ARCHIVE_LEAD","ENTERPRISE_LEAD",id,{status:"CLOSED"});
    return tx.enterpriseLead.findUnique({where:{id},select:leadSelect});
  });
}
async function attempts(db,query){
  const p=pagination(query);
  const trash=query.trash==="true"||query.trash===true;
  let where={deletedAt:trash?{not:null}:null};
  if(p.search){
    const matching=await db.student.findMany({where:searchWhere(p.search,["name","email"]),select:{id:true},take:1000});
    where={...where,OR:[{studentId:{in:matching.map(s=>s.id)}},{id:{contains:p.search.replace(/^#\s*/,""),mode:"insensitive"}},{simulation:{title:{contains:p.search,mode:"insensitive"}}}]};
  }
  const [rows,total]=await Promise.all([db.attempt.findMany({where,skip:p.skip,take:p.take,orderBy:{registeredAt:"desc"},select:{id:true,studentId:true,startedAt:true,finishedAt:true,registeredAt:true,deletedAt:true,finishedReason:true,planAtAttempt:true,simulation:{select:{title:true,publicId:true}},answers:{select:{alternative:{select:{isCorrect:true}}}}}}),db.attempt.count({where})]);
  const studentIds=[...new Set(rows.map(a=>a.studentId))];
  const students=studentIds.length?await db.student.findMany({where:{id:{in:studentIds}},select:{id:true,name:true,email:true}}):[];
  const map=new Map(students.map(s=>[s.id,s]));
  const items=rows.map(({answers,...a})=>{const totalQuestions=answers.length,totalCorrect=answers.filter(x=>x.alternative?.isCorrect).length;return {...a,student:map.get(a.studentId)??null,totalQuestions,totalCorrect,accuracy:totalQuestions?Math.round(totalCorrect/totalQuestions*1000)/10:null};});
  return {items,total,page:p.page,pageSize:p.pageSize};
}
const collaborators=(db,query={})=>{
  const p=pagination(query);
  if(query.removed!=null&&!["true","false",true,false].includes(query.removed))throw fail("Filtro de exclusão inválido.");
  const removed=query.removed===true||query.removed==="true";
  const where={removedAt:removed?{not:null}:null};
  if(query.role!=null&&query.role!==""){
    if(!staffRoles.includes(query.role))throw fail("Função inválida.");
    where.roles={has:query.role};
  }
  if(p.search)where.OR=[
    {username:{contains:p.search,mode:"insensitive"}},
    {promoCode:{contains:p.search,mode:"insensitive"}},
    {student:searchWhere(p.search,["name","email"])},
    {linkedStudent:searchWhere(p.search,["name","email"])}
  ];
  return list(db.staffAccess,where,collaboratorSelect,p).then(result=>({...result,items:result.items.map(publicCollaborator)}));
};
async function grantCollaborator(db,actor,input){
  const body=pickInput(input,["name","email","username","password","role","roles","promoCode","commissionBps"]);
  const roles=normalizeRoleInput(body), role=roles[0];
  const username=usernameValue(body.username);
  const email=body.email==null||body.email===""?null:validEmail(body.email);
  if(email?.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
  const hasCoupon=earnsCommission(roles);
  if(!hasCoupon&&((body.promoCode!=null&&body.promoCode!=="")||(body.commissionBps!=null&&body.commissionBps!==0)))throw fail("Código e comissão são exclusivos de divulgadores.");
  if(hasCoupon&&body.promoCode!=null&&!(typeof body.promoCode==="string"&&body.promoCode.trim()===""))customPromoCode(body.promoCode);
  const commissionBps=hasCoupon?commissionValue(body.commissionBps??0):0;
  const passwordHash=await passwordValue(body.password);
  return transact(db,async tx=>{
    const duplicate=await tx.staffAccess.findUnique({where:{username},select:{studentId:true,removedAt:true}});
    if(duplicate)throw fail(duplicate.removedAt?"Este usuário está na lixeira. Restaure o colaborador em vez de criar outro.":"Usuário já utilizado.",409);
    const backingEmail=email??username+"@staff.vestibule.invalid";
    let student=await tx.student.findFirst({where:{email:backingEmail,accountScope:{in:["PERSONAL","NON_STUDENT"]}},orderBy:{accountScope:"desc"},select:{id:true,role:true,status:true}});
    if(student&&(student.role!=="STUDENT"||student.status!=="ACTIVE"))throw fail("Conta vinculada deve ser de estudante ativo.",409);
    if(!student){
      // A staff-only account uses a backing identity but has no student credentials.
      // The reserved address cannot receive mail and is never exposed as a user login.
      student=await tx.student.create({
        data:{name:nameValue(body.name),email:backingEmail,accountScope:"NON_STUDENT",role:"STUDENT",status:"ACTIVE",passwordHash:null},
        select:{id:true,role:true,status:true}
      });
    }
    const existing=await tx.staffAccess.findUnique({where:{studentId:student.id},select:{removedAt:true}});
    if(existing?.removedAt)throw fail("Este colaborador está na lixeira. Restaure o acesso existente.",409);
    if(student.id===actor||existing)throw fail("Conta já possui acesso de colaborador.",409);
    const linked=await tx.staffAccess.findUnique({where:{linkedStudentId:student.id},select:{studentId:true,removedAt:true}});
    if(linked)throw fail(linked.removedAt?"Este aluno já está vinculado a um colaborador na lixeira. Restaure ou remova o vínculo existente.":"Este aluno já está vinculado a outro colaborador.",409);
    const promoCode=hasCoupon?await availablePromoCode(tx,body.promoCode,username,commissionBps,student.id):null;
    const item=await tx.staffAccess.create({data:{studentId:student.id,role,roles,active:true,username,passwordHash,promoCode,commissionBps},select:collaboratorSelect});
    await audit(tx,actor,"GRANT_STAFF","STAFF",student.id,{role,roles,username,promoCode,commissionBps});
    return publicCollaborator(item);
  });
}
async function updateCollaborator(db,actor,id,input){
  const body=pickInput(input,["active","username","password","role","roles","promoCode","commissionBps","restore","studentEmail"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  if(actor===id)throw fail("Não é permitido alterar seu próprio acesso.",403);
  if(Object.hasOwn(body,"restore")&&body.restore!==true)throw fail("Restauração inválida.");
  const passwordHash=Object.hasOwn(body,"password")?await passwordValue(body.password):undefined;
  return transact(db,async tx=>{
    const prev=await tx.staffAccess.findUnique({where:{studentId:id},select:{role:true,roles:true,active:true,username:true,promoCode:true,commissionBps:true,passwordHash:true,removedAt:true,linkedStudentId:true,student:{select:{email:true,passwordHash:true,googleId:true}}}});
    if(!prev)throw fail("Colaborador não encontrado.",404);
    if(prev.role==="ADMIN"||hasStaffRole(prev,"ADMIN"))throw fail("Acesso administrativo protegido.",403);
    if(prev.removedAt&&!body.restore)throw fail("Colaborador excluído. Restaure antes de alterar.",409);
    if(!prev.removedAt&&body.restore)throw fail("Colaborador não está excluído.",409);
    const data=body.restore?{removedAt:null,active:false}:{};
    if(Object.hasOwn(body,"studentEmail")){
      const raw=body.studentEmail;
      if(raw!==null&&typeof raw!=="string")throw fail("Informe um e-mail válido.");
      const email=raw===null||raw.trim()===""?null:validEmail(raw);
      if(email?.endsWith("@staff.vestibule.invalid"))throw fail("Informe o e-mail de uma conta real de aluno.");
      const backingEmail=prev.student?.email;
      if(typeof backingEmail!=="string")throw fail("Identidade do colaborador não encontrada.",409);
      // Legacy direct identities cannot be reassigned to another primary key.
      if(isDirectStudentIdentity(prev.student)){
        if(email!==backingEmail.toLowerCase())throw fail("Este colaborador já utiliza uma conta de aluno como identidade-base. O vínculo original é protegido.",409);
      }else if(email===null){
        if(prev.linkedStudentId)data.linkedStudentId=null;
      }else{
        const linkedStudent=await tx.student.findFirst({where:{email,accountScope:"PERSONAL"},select:{id:true,role:true,status:true,deletedAt:true}});
        if(!linkedStudent)throw fail("Nenhuma conta de aluno foi encontrada para este e-mail.",404);
        if(linkedStudent.role!=="STUDENT"||linkedStudent.status!=="ACTIVE"||linkedStudent.deletedAt)throw fail("O vínculo requer uma conta de aluno ativa.",409);
        if(linkedStudent.id===id||linkedStudent.id===actor)throw fail("Esta conta não pode ser vinculada ao colaborador.",409);
        const direct=await tx.staffAccess.findUnique({where:{studentId:linkedStudent.id},select:{studentId:true,removedAt:true}});
        if(direct)throw fail(direct.removedAt?"Este aluno já possui acesso de colaborador na lixeira. Restaure o cadastro existente.":"Este aluno já possui acesso de colaborador.",409);
        const owner=await tx.staffAccess.findUnique({where:{linkedStudentId:linkedStudent.id},select:{studentId:true,removedAt:true}});
        if(owner&&owner.studentId!==id)throw fail(owner.removedAt?"Este aluno já está vinculado a um colaborador na lixeira. Restaure ou remova o vínculo existente.":"Este aluno já está vinculado a outro colaborador.",409);
        if(prev.linkedStudentId!==linkedStudent.id)data.linkedStudentId=linkedStudent.id;
      }
    }
    const prevRoles=rolesOf(prev);
    const explicitRoles=Object.hasOwn(body,"role")||Object.hasOwn(body,"roles");
    const roles=explicitRoles?normalizeRoleInput(body):collaboratorsRoles.filter(r=>prevRoles.includes(r));
    if(!roles.length)throw fail("Função inválida.");
    if(explicitRoles){data.role=roles[0];data.roles=roles;}
    const rolesChanged=explicitRoles&&collaboratorsRoles.some(r=>prevRoles.includes(r)!==roles.includes(r));
    if(Object.hasOwn(body,"active")){
      if(typeof body.active!=="boolean")throw fail("Status inválido.");
      data.active=body.active;
    }
    if(Object.hasOwn(body,"username"))data.username=usernameValue(body.username);
    if(passwordHash!==undefined)data.passwordHash=passwordHash;
    if(earnsCommission(roles)){
      if(Object.hasOwn(body,"commissionBps"))data.commissionBps=commissionValue(body.commissionBps);
      else if(!earnsCommission(prevRoles))data.commissionBps=0;
      if(Object.hasOwn(body,"promoCode")||!prev.promoCode){
        if(Object.hasOwn(body,"promoCode")&&body.promoCode===null)throw fail("Informe um código ou deixe em branco para geração automática.");
        data.promoCode=await availablePromoCode(tx,body.promoCode,data.username??prev.username,data.commissionBps??prev.commissionBps??0,id);
      }
    }else{
      if((body.promoCode!=null&&body.promoCode!=="")||(body.commissionBps!=null&&body.commissionBps!==0))throw fail("Código e comissão são exclusivos de divulgadores.");
      data.promoCode=null;
      data.commissionBps=0;
    }
    if((data.active??prev.active)&&(!(data.username??prev.username)||!(data.passwordHash??prev.passwordHash)))throw fail("Defina usuário e senha para habilitar o acesso.");
    const item=await tx.staffAccess.update({where:{studentId:id},data,select:collaboratorSelect});
    if(body.restore||data.active===false||Object.hasOwn(data,"passwordHash")||rolesChanged||(data.username&&data.username!==prev.username)){
      await tx.staffSession.deleteMany({where:{studentId:id}});
    }
    if(prevRoles.includes("SALES")&&(!item.active||!roles.includes("SALES"))&&(prev.active||rolesChanged))await reopenAssignedTickets(tx,actor,id,"STAFF_UNAVAILABLE");
    const snapshot=({role,roles,active,username,promoCode,commissionBps,removedAt,linkedStudentId})=>({role,roles,active,username,promoCode,commissionBps,removedAt,linkedStudentId});
    await audit(tx,actor,body.restore?"RESTORE_STAFF":"UPDATE_STAFF","STAFF",id,{before:snapshot(prev),after:snapshot(item),passwordChanged:passwordHash!==undefined});
    return publicCollaborator(item);
  });
}
async function removeCollaborator(db,actor,id){
  if(actor===id)throw fail("Não é permitido excluir seu próprio acesso.",403);
  return transact(db,async tx=>{
    const current=await tx.staffAccess.findUnique({where:{studentId:id},select:collaboratorSelect});
    if(!current)throw fail("Colaborador não encontrado.",404);
    if(current.role==="ADMIN"||hasStaffRole(current,"ADMIN"))throw fail("Acesso administrativo protegido.",403);
    if(current.removedAt)return publicCollaborator(current);
    const item=await tx.staffAccess.update({where:{studentId:id},data:{active:false,removedAt:new Date()},select:collaboratorSelect});
    await tx.staffSession.deleteMany({where:{studentId:id}});
    if(hasStaffRole(current,"SALES"))await reopenAssignedTickets(tx,actor,id,"STAFF_REMOVED");
    await audit(tx,actor,"REMOVE_STAFF","STAFF",id,{role:current.role,roles:rolesOf(current),username:current.username,wasActive:current.active,removedAt:item.removedAt});
    return publicCollaborator(item);
  });
}
const sales=staff=>{if(!hasStaffRole(staff,"AFFILIATE"))throw fail("Acesso não autorizado.",403);return {code:staff.promoCode??null,active:staff.active,commissionBps:staff.commissionBps??0};};
module.exports={overview,users,createUser,updateUser,institutions,createInstitution,updateInstitution,updateLead,convertLead,archiveLead,attempts,collaborators,grantCollaborator,updateCollaborator,removeCollaborator,sales,pagination,actualStudentWhere};
