const {randomBytes}=require("node:crypto");
const fail=(msg,status=400)=>Object.assign(new Error(msg),{status});
const userSelect={id:true,name:true,email:true,nickname:true,status:true,role:true,studentType:true,institutionCode:true,planActive:true,planExpiresAt:true,createdAt:true,lastLoginAt:true};
const collaboratorSelect={studentId:true,role:true,active:true,promoCode:true,createdAt:true,student:{select:{id:true,name:true,email:true,status:true}}};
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
const normalizeCode=(value,prefix)=>{
  const code=value==null||value===""?prefix+"-"+randomBytes(8).toString("hex").toUpperCase():typeof value==="string"?value.trim().toUpperCase():"";
  if(!(prefix==="VENDAS"?/^[A-Z0-9_-]{1,64}$/:/^[A-Z0-9_-]{4,64}$/).test(code))throw fail("Código inválido.");
  return code;
};
async function overview(db,staff){
  if(staff.role==="SALES")return {role:"SALES",code:staff.promoCode??null};
  if(staff.role==="CONTENT"){
    const [simulations,published]=await Promise.all([db.simulation.count(),db.simulation.count({where:{published:true}})]);
    return {role:"CONTENT",totals:{simulations,published}};
  }
  if(staff.role!=="ADMIN")throw fail("Acesso não autorizado.",403);
  const [users,institutions,leads,simulations,attempts]=await Promise.all([
    db.student.count({where:{role:"STUDENT"}}),db.student.count({where:{role:"INSTITUTION"}}),db.enterpriseLead.count(),db.simulation.count(),db.attempt.count()
  ]);
  return {role:"ADMIN",totals:{users,institutions,leads,simulations,attempts}};
}
const users=(db,query)=>{const p=pagination(query);return list(db.student,{role:"STUDENT",...searchWhere(p.search,["name","email","nickname"])},userSelect,p);};
async function updateUser(db,actor,id,input){
  const body=pickInput(input,["status","planActive","planExpiresAt"]);
  if(actor===id)throw fail("Não é permitido alterar sua própria conta administrativa.",403);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  return transact(db,async tx=>{
    const user=await tx.student.findUnique({where:{id},select:userSelect});
    if(!user||user.role!=="STUDENT")throw fail("Estudante não encontrado.",404);
    const staff=await tx.staffAccess.findUnique({where:{studentId:id},select:{studentId:true}});
    const data={};
    if(Object.hasOwn(body,"status")){
      if(!["ACTIVE","PENDING","SUSPENDED"].includes(body.status))throw fail("Status inválido.");
      if(staff&&body.status!=="ACTIVE")throw fail("Colaborador protegido: gerencie o acesso pela área de colaboradores.",403);
      data.status=body.status;
    }
    if(Object.hasOwn(body,"planActive")||Object.hasOwn(body,"planExpiresAt")){
      const plan=body.planActive??user.planActive;
      if(!["FREE","PRO","PREMIUM"].includes(plan))throw fail("Plano inválido.");
      let expires=Object.hasOwn(body,"planExpiresAt")?body.planExpiresAt:user.planExpiresAt;
      if(Object.hasOwn(body,"planExpiresAt")&&expires!==null&&
        (typeof expires!=="string"||!/^\d{4}-\d\d-\d\dT/.test(expires)||!Number.isFinite(+new Date(expires))))throw fail("Validade inválida.");
      if(plan==="FREE" && Object.hasOwn(body,"planExpiresAt") && expires!==null)throw fail("O plano Free não tem validade de assinatura.");
      data.planActive=plan;
      data.planExpiresAt=plan==="FREE"?null:expires===null?null:new Date(expires);
      // Manual entitlements must not reuse purchase credits from a prior plan.
      if(plan!==user.planActive || String(data.planExpiresAt)!==String(user.planExpiresAt)){data.planStartedAt=null;data.planPaidCents=null;}
    }
    const item=await tx.student.update({where:{id},data,select:userSelect});
    if(data.status&&data.status!=="ACTIVE")await tx.studentSession.deleteMany({where:{studentId:id}});
    await audit(tx,actor,"UPDATE_USER","STUDENT",id,{before:{status:user.status,planActive:user.planActive,planExpiresAt:user.planExpiresAt},after:{status:item.status,planActive:item.planActive,planExpiresAt:item.planExpiresAt}});
    return item;
  });
}
const leadSelect={id:true,institutionName:true,city:true,cnpj:true,studentCount:true,representativeName:true,role:true,email:true,whatsapp:true,moduleIds:true,billingCycle:true,totalCents:true,status:true,createdAt:true};
async function institutions(db,query){
  const p=pagination(query);
  const [accounts,leads]=await Promise.all([list(db.student,{role:"INSTITUTION",...searchWhere(p.search,["name","email","institutionCode"])},userSelect,p),list(db.enterpriseLead,searchWhere(p.search,["institutionName","email","representativeName","city"]),leadSelect,p)]);
  return {...accounts,leads:leads.items,leadsTotal:leads.total};
}
async function createInstitution(db,actor,input){
  const body=pickInput(input,["name","email","institutionCode"]);
  const name=nameValue(body.name), email=validEmail(body.email),institutionCode=normalizeCode(body.institutionCode,"INST");
  return transact(db,async tx=>{
    if(await tx.student.findFirst({where:{role:"INSTITUTION",institutionCode:{equals:institutionCode,mode:"insensitive"}},select:{id:true}}))throw fail("Código já utilizado.",409);
    const item=await tx.student.create({data:{name,email,role:"INSTITUTION",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode},select:userSelect});
    await audit(tx,actor,"CREATE_INSTITUTION","INSTITUTION",item.id,{institutionCode});return item;
  });
}
async function updateLead(db,actor,id,input){
  const body=pickInput(input,["status"]);
  if(!["PENDING_CONTACT","CONTACTED","CLOSED"].includes(body.status))throw fail("Status inválido.");
  return transact(db,async tx=>{
    const prev=await tx.enterpriseLead.findUnique({where:{id},select:{status:true}});
    if(!prev)throw fail("Solicitação não encontrada.",404);
    const item=await tx.enterpriseLead.update({where:{id},data:{status:body.status},select:leadSelect});
    await audit(tx,actor,"UPDATE_LEAD","ENTERPRISE_LEAD",id,{before:prev.status,after:item.status});return item;
  });
}
async function attempts(db,query){
  const p=pagination(query);
  let where={};
  if(p.search){
    const matching=await db.student.findMany({where:searchWhere(p.search,["name","email"]),select:{id:true},take:1000});
    where={OR:[{studentId:{in:matching.map(s=>s.id)}},{simulation:{title:{contains:p.search,mode:"insensitive"}}}]};
  }
  const [rows,total]=await Promise.all([db.attempt.findMany({where,skip:p.skip,take:p.take,orderBy:{registeredAt:"desc"},select:{id:true,studentId:true,startedAt:true,finishedAt:true,registeredAt:true,planAtAttempt:true,simulation:{select:{title:true,publicId:true}},answers:{select:{alternative:{select:{isCorrect:true}}}}}}),db.attempt.count({where})]);
  const studentIds=[...new Set(rows.map(a=>a.studentId))];
  const students=studentIds.length?await db.student.findMany({where:{id:{in:studentIds}},select:{id:true,name:true,email:true}}):[];
  const map=new Map(students.map(s=>[s.id,s]));
  const items=rows.map(({answers,...a})=>{const totalQuestions=answers.length,totalCorrect=answers.filter(x=>x.alternative?.isCorrect).length;return {...a,student:map.get(a.studentId)??null,totalQuestions,totalCorrect,accuracy:totalQuestions?Math.round(totalCorrect/totalQuestions*1000)/10:null};});
  return {items,total,page:p.page,pageSize:p.pageSize};
}
const collaborators=(db,query)=>{
  const p=pagination(query);
  const where=p.search?{OR:[{promoCode:{contains:p.search,mode:"insensitive"}},{student:searchWhere(p.search,["name","email"])}]}:{};
  return list(db.staffAccess,where,collaboratorSelect,p);
};
async function grantCollaborator(db,actor,input){
  const body=pickInput(input,["email","role","promoCode"]);
  const email=validEmail(body.email);
  if(!["SALES","CONTENT"].includes(body.role))throw fail("Função inválida.");
  if(body.role==="CONTENT"&&body.promoCode!=null&&body.promoCode!=="")throw fail("Código é exclusivo de vendas.");
  const promoCode=body.role==="SALES"?normalizeCode(body.promoCode,"VENDAS"):null;
  return transact(db,async tx=>{
    const student=await tx.student.findUnique({where:{email},select:{id:true,role:true,status:true}});
    if(!student||student.role!=="STUDENT"||student.status!=="ACTIVE")throw fail("Cadastre primeiro uma conta de estudante ativa.",404);
    if(student.id===actor||await tx.staffAccess.findUnique({where:{studentId:student.id}}))throw fail("Conta já possui acesso de colaborador.",409);
    const item=await tx.staffAccess.create({data:{studentId:student.id,role:body.role,active:true,promoCode},select:collaboratorSelect});
    await audit(tx,actor,"GRANT_STAFF","STAFF",student.id,{role:body.role,promoCode});return item;
  });
}
async function updateCollaborator(db,actor,id,input){
  const body=pickInput(input,["active","promoCode"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  if(actor===id)throw fail("Não é permitido alterar seu próprio acesso.",403);
  return transact(db,async tx=>{
    const prev=await tx.staffAccess.findUnique({where:{studentId:id},select:{role:true,active:true,promoCode:true}});
    if(!prev)throw fail("Colaborador não encontrado.",404);
    if(prev.role==="ADMIN")throw fail("Acesso administrativo protegido.",403);
    const data={};
    if(Object.hasOwn(body,"active")){if(typeof body.active!=="boolean")throw fail("Status inválido.");data.active=body.active;}
    if(Object.hasOwn(body,"promoCode")){if(prev.role!=="SALES")throw fail("Código é exclusivo de vendas.");data.promoCode=normalizeCode(body.promoCode,"VENDAS");}
    const item=await tx.staffAccess.update({where:{studentId:id},data,select:collaboratorSelect});
    await audit(tx,actor,"UPDATE_STAFF","STAFF",id,{before:prev,after:{active:item.active,promoCode:item.promoCode}});return item;
  });
}
const sales=staff=>({code:staff.promoCode??null,active:staff.active});
module.exports={overview,users,updateUser,institutions,createInstitution,updateLead,attempts,collaborators,grantCollaborator,updateCollaborator,sales,pagination};