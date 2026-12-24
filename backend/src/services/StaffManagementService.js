const {randomBytes}=require("node:crypto");
const bcrypt=require("bcrypt");
const staffRoles=["ADMIN","SALES","AFFILIATE","CONTENT"];
const collaboratorsRoles=staffRoles.filter(r=>r!=="ADMIN");
const earnsCommission=role=>role==="SALES"||role==="AFFILIATE";
const fail=(msg,status=400)=>Object.assign(new Error(msg),{status});
const userSelect={id:true,name:true,email:true,nickname:true,phone:true,status:true,role:true,studentType:true,institutionCode:true,planActive:true,planExpiresAt:true,createdAt:true,lastLoginAt:true};
const collaboratorSelect={studentId:true,role:true,active:true,username:true,promoCode:true,commissionBps:true,removedAt:true,createdAt:true,student:{select:{id:true,name:true,email:true,status:true}}};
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
const usernameValue=value=>{
  const username=typeof value==="string"?value.trim().toLowerCase():"";
  if(!/^[a-z0-9_.-]{3,64}$/.test(username))throw fail("Usuário inválido. Use 3 a 64 letras, números, pontos, traços ou sublinhados.");
  return username;
};
function commissionValue(value){
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0||value>10000)throw fail("A comissão deve estar entre 0 e 100%.");
  return value;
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
const actualStudentWhere={role:"STUDENT",AND:[{NOT:{email:{endsWith:"@staff.vestibule.invalid"}}},{OR:[{passwordHash:{not:null}},{googleId:{not:null}},{staffAccess:{is:null}}]}]};
async function overview(db,staff){
  if(staff.role==="AFFILIATE")return {role:staff.role,code:staff.promoCode??null,commissionBps:staff.commissionBps??0};
  if(staff.role==="SALES"){
    const [institutions,leads,users,openSupport]=await Promise.all([db.student.count({where:{role:"INSTITUTION"}}),db.enterpriseLead.count(),db.student.count({where:actualStudentWhere}),db.supportTicket.count({where:{status:{in:["OPEN","IN_PROGRESS"]}}})]);
    return {role:staff.role,code:staff.promoCode??null,commissionBps:staff.commissionBps??0,totals:{institutions,leads,users,openSupport}};
  }
  if(staff.role==="CONTENT"){
    const [simulations,published]=await Promise.all([db.simulation.count(),db.simulation.count({where:{published:true}})]);
    return {role:"CONTENT",totals:{simulations,published}};
  }
  if(staff.role!=="ADMIN")throw fail("Acesso não autorizado.",403);
  const [users,institutions,leads,simulations,attempts,collaborators,sales,affiliates,content,openSupport]=await Promise.all([
    db.student.count({where:actualStudentWhere}),db.student.count({where:{role:"INSTITUTION"}}),db.enterpriseLead.count(),db.simulation.count(),db.attempt.count(),
    db.staffAccess.count({where:{removedAt:null}}),db.staffAccess.count({where:{role:"SALES",removedAt:null}}),db.staffAccess.count({where:{role:"AFFILIATE",removedAt:null}}),db.staffAccess.count({where:{role:"CONTENT",removedAt:null}}),db.supportTicket.count({where:{status:{in:["OPEN","IN_PROGRESS"]}}})
  ]);
  return {role:"ADMIN",totals:{users,institutions,leads,simulations,attempts,collaborators,sales,affiliates,content,openSupport}};
}
const users=(db,query)=>{const p=pagination(query);return list(db.student,{...actualStudentWhere,...searchWhere(p.search,["name","email","nickname","phone"])},userSelect,p);};
async function createUser(db,actor,input,actorRole="ADMIN"){
  if(!["ADMIN","SALES"].includes(actorRole))throw fail("Acesso não autorizado.",403);
  const body=pickInput(input,["name","email","nickname","phone","password","status","planActive","planExpiresAt"]);
  if(actorRole==="SALES"&&((Object.hasOwn(body,"planActive")&&body.planActive!=="FREE")||(Object.hasOwn(body,"status")&&body.status!=="ACTIVE")||(Object.hasOwn(body,"planExpiresAt")&&body.planExpiresAt!==null)))throw fail("Comercial só pode cadastrar estudantes Free ativos.",403);
  const fields=profileFields(body);
  const data={...fields,name:nameValue(body.name),email:validEmail(body.email),role:"STUDENT",status:statusValue(body.status??"ACTIVE"),...entitlementFields(body,{planActive:"FREE",planExpiresAt:null}),...(actorRole==="SALES"?{status:"ACTIVE",planActive:"FREE",planExpiresAt:null}:{})};
  if(data.email.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
  data.passwordHash=await passwordValue(body.password);
  return transact(db,async tx=>{
    const item=await tx.student.create({data,select:userSelect});
    await audit(tx,actor,"CREATE_USER","STUDENT",item.id,{status:item.status,planActive:item.planActive,planExpiresAt:item.planExpiresAt});
    return item;
  });
}
async function updateUser(db,actor,id,input,actorRole="ADMIN"){
  if(!["ADMIN","SALES"].includes(actorRole))throw fail("Acesso não autorizado.",403);
  const body=pickInput(input,["name","email","nickname","phone","status","planActive","planExpiresAt"]);
  if(actorRole==="SALES"&&Object.keys(body).some(k=>!["name","nickname","phone"].includes(k)))throw fail("Comercial só pode alterar nome, apelido e telefone. Para alterar login ou assinatura, acione a administração.",403);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  if(actor===id&&Object.hasOwn(body,"status")&&body.status!=="ACTIVE")throw fail("Não é permitido suspender sua própria conta administrativa.",403);
  return transact(db,async tx=>{
    const user=await tx.student.findFirst({where:{...actualStudentWhere,id},select:userSelect});
    if(!user||user.role!=="STUDENT")throw fail("Estudante não encontrado.",404);
    const staff=await tx.staffAccess.findUnique({where:{studentId:id},select:{studentId:true}});
    if(actorRole==="SALES"&&staff)throw fail("Conta vinculada a colaborador: somente a administração pode alterar.",403);
    const data={...profileFields(body),...entitlementFields(body,user)};
    if(Object.hasOwn(data,"email")){
      if(data.email.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
      if(data.email!==user.email){data.emailVerifiedAt=null;}
    }
    if(Object.hasOwn(body,"status")){
      data.status=statusValue(body.status);
      if(staff&&data.status!=="ACTIVE")throw fail("Colaborador protegido: gerencie o acesso pela área de colaboradores.",403);
    }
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
async function updateInstitution(db,actor,id,input){
  const body=pickInput(input,["name","email","institutionCode","status"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  const data={};
  if(Object.hasOwn(body,"name"))data.name=nameValue(body.name);
  if(Object.hasOwn(body,"email"))data.email=validEmail(body.email);
  if(Object.hasOwn(body,"status"))data.status=statusValue(body.status);
  if(Object.hasOwn(body,"institutionCode"))data.institutionCode=normalizeCode(body.institutionCode,"INST");
  return transact(db,async tx=>{
    const current=await tx.student.findUnique({where:{id},select:userSelect});
    if(!current||current.role!=="INSTITUTION")throw fail("Instituição não encontrada.",404);
    if(data.institutionCode&&data.institutionCode!==current.institutionCode){
      if(current.institutionCode&&await tx.student.count({where:{role:"STUDENT",institutionCode:{equals:current.institutionCode,mode:"insensitive"}}}))throw fail("Há estudantes vinculados ao código atual. Preserve o vínculo antes de alterar.",409);
      if(await tx.student.findFirst({where:{id:{not:id},role:"INSTITUTION",institutionCode:{equals:data.institutionCode,mode:"insensitive"}},select:{id:true}}))throw fail("Código já utilizado.",409);
    }
    const item=await tx.student.update({where:{id},data,select:userSelect});
    await audit(tx,actor,"UPDATE_INSTITUTION","INSTITUTION",id,{fields:Object.keys(body),status:item.status,institutionCode:item.institutionCode});
    return item;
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
const collaborators=(db,query={})=>{
  const p=pagination(query);
  if(query.removed!=null&&!["true","false",true,false].includes(query.removed))throw fail("Filtro de exclusão inválido.");
  const removed=query.removed===true||query.removed==="true";
  const where={removedAt:removed?{not:null}:null};
  if(query.role!=null&&query.role!==""){
    if(!staffRoles.includes(query.role))throw fail("Função inválida.");
    where.role=query.role;
  }
  if(p.search)where.OR=[
    {username:{contains:p.search,mode:"insensitive"}},
    {promoCode:{contains:p.search,mode:"insensitive"}},
    {student:searchWhere(p.search,["name","email"])}
  ];
  return list(db.staffAccess,where,collaboratorSelect,p);
};
async function grantCollaborator(db,actor,input){
  const body=pickInput(input,["name","email","username","password","role","promoCode","commissionBps"]);
  if(!collaboratorsRoles.includes(body.role))throw fail("Função inválida.");
  const username=usernameValue(body.username);
  const email=body.email==null||body.email===""?null:validEmail(body.email);
  if(email?.endsWith("@staff.vestibule.invalid"))throw fail("Domínio reservado para acessos internos.");
  const hasCoupon=earnsCommission(body.role);
  if(!hasCoupon&&((body.promoCode!=null&&body.promoCode!=="")||(body.commissionBps!=null&&body.commissionBps!==0)))throw fail("Código e comissão são exclusivos das funções comerciais.");
  const promoCode=hasCoupon?normalizeCode(body.promoCode,"VENDAS"):null;
  const commissionBps=hasCoupon?commissionValue(body.commissionBps??0):0;
  const passwordHash=await passwordValue(body.password);
  return transact(db,async tx=>{
    const duplicate=await tx.staffAccess.findUnique({where:{username},select:{studentId:true,removedAt:true}});
    if(duplicate)throw fail(duplicate.removedAt?"Este usuário está na lixeira. Restaure o colaborador em vez de criar outro.":"Usuário já utilizado.",409);
    const backingEmail=email??username+"@staff.vestibule.invalid";
    let student=await tx.student.findUnique({where:{email:backingEmail},select:{id:true,role:true,status:true}});
    if(student&&(student.role!=="STUDENT"||student.status!=="ACTIVE"))throw fail("Conta vinculada deve ser de estudante ativo.",409);
    if(!student){
      // A staff-only account uses a backing identity but has no student credentials.
      // The reserved address cannot receive mail and is never exposed as a user login.
      student=await tx.student.create({
        data:{name:nameValue(body.name),email:backingEmail,role:"STUDENT",status:"ACTIVE",passwordHash:null},
        select:{id:true,role:true,status:true}
      });
    }
    const existing=await tx.staffAccess.findUnique({where:{studentId:student.id},select:{removedAt:true}});
    if(existing?.removedAt)throw fail("Este colaborador está na lixeira. Restaure o acesso existente.",409);
    if(student.id===actor||existing)throw fail("Conta já possui acesso de colaborador.",409);
    const item=await tx.staffAccess.create({data:{studentId:student.id,role:body.role,active:true,username,passwordHash,promoCode,commissionBps},select:collaboratorSelect});
    await audit(tx,actor,"GRANT_STAFF","STAFF",student.id,{role:body.role,username,promoCode,commissionBps});
    return item;
  });
}
async function updateCollaborator(db,actor,id,input){
  const body=pickInput(input,["active","username","password","role","promoCode","commissionBps","restore"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  if(actor===id)throw fail("Não é permitido alterar seu próprio acesso.",403);
  if(Object.hasOwn(body,"restore")&&body.restore!==true)throw fail("Restauração inválida.");
  const passwordHash=Object.hasOwn(body,"password")?await passwordValue(body.password):undefined;
  return transact(db,async tx=>{
    const prev=await tx.staffAccess.findUnique({where:{studentId:id},select:{role:true,active:true,username:true,promoCode:true,commissionBps:true,passwordHash:true,removedAt:true}});
    if(!prev)throw fail("Colaborador não encontrado.",404);
    if(prev.role==="ADMIN")throw fail("Acesso administrativo protegido.",403);
    if(prev.removedAt&&!body.restore)throw fail("Colaborador excluído. Restaure antes de alterar.",409);
    if(!prev.removedAt&&body.restore)throw fail("Colaborador não está excluído.",409);
    const data=body.restore?{removedAt:null,active:false}:{};
    const role=Object.hasOwn(body,"role")?body.role:prev.role;
    if(!collaboratorsRoles.includes(role))throw fail("Função inválida.");
    if(Object.hasOwn(body,"role"))data.role=role;
    if(Object.hasOwn(body,"active")){
      if(typeof body.active!=="boolean")throw fail("Status inválido.");
      data.active=body.active;
    }
    if(Object.hasOwn(body,"username"))data.username=usernameValue(body.username);
    if(passwordHash!==undefined)data.passwordHash=passwordHash;
    if(earnsCommission(role)){
      if(Object.hasOwn(body,"promoCode")||!prev.promoCode)data.promoCode=normalizeCode(body.promoCode,"VENDAS");
      if(Object.hasOwn(body,"commissionBps"))data.commissionBps=commissionValue(body.commissionBps);
    }else{
      if((body.promoCode!=null&&body.promoCode!=="")||(body.commissionBps!=null&&body.commissionBps!==0))throw fail("Código e comissão são exclusivos das funções comerciais.");
      data.promoCode=null;
      data.commissionBps=0;
    }
    if((data.active??prev.active)&&(!(data.username??prev.username)||!(data.passwordHash??prev.passwordHash)))throw fail("Defina usuário e senha para habilitar o acesso.");
    const item=await tx.staffAccess.update({where:{studentId:id},data,select:collaboratorSelect});
    if(body.restore||data.active===false||Object.hasOwn(data,"passwordHash")||(data.role&&data.role!==prev.role)||(data.username&&data.username!==prev.username)){
      await tx.staffSession.deleteMany({where:{studentId:id}});
    }
    const snapshot=({role,active,username,promoCode,commissionBps,removedAt})=>({role,active,username,promoCode,commissionBps,removedAt});
    await audit(tx,actor,body.restore?"RESTORE_STAFF":"UPDATE_STAFF","STAFF",id,{before:snapshot(prev),after:snapshot(item),passwordChanged:passwordHash!==undefined});
    return item;
  });
}
async function removeCollaborator(db,actor,id){
  if(actor===id)throw fail("Não é permitido excluir seu próprio acesso.",403);
  return transact(db,async tx=>{
    const current=await tx.staffAccess.findUnique({where:{studentId:id},select:collaboratorSelect});
    if(!current)throw fail("Colaborador não encontrado.",404);
    if(current.role==="ADMIN")throw fail("Acesso administrativo protegido.",403);
    if(current.removedAt)return current;
    const item=await tx.staffAccess.update({where:{studentId:id},data:{active:false,removedAt:new Date()},select:collaboratorSelect});
    await tx.staffSession.deleteMany({where:{studentId:id}});
    await audit(tx,actor,"REMOVE_STAFF","STAFF",id,{role:current.role,username:current.username,wasActive:current.active,removedAt:item.removedAt});
    return item;
  });
}
const sales=staff=>({code:staff.promoCode??null,active:staff.active,commissionBps:staff.commissionBps??0});
module.exports={overview,users,createUser,updateUser,institutions,createInstitution,updateInstitution,updateLead,attempts,collaborators,grantCollaborator,updateCollaborator,removeCollaborator,sales,pagination,actualStudentWhere};
