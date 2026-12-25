const crypto=require("node:crypto");
const {hasStaffRole}=require("./staffRoles");
const categories=Object.freeze(["Acesso à conta","Dúvidas sobre planos","Problema técnico","Comercial e instituições","Privacidade e dados","Sugestão","Outros"]);
const statuses=["OPEN","IN_PROGRESS","RESOLVED"];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const digest=value=>crypto.createHash("sha256").update(value).digest("hex");
function clean(v,min,max,label){
 const str=typeof v==="string"?v.trim():"";
 if(str.length<min||str.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(str))throw fail(label+" inválido.");
 return str;
}
function normalize(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["name","email","category","message","website"].includes(k)))throw fail("Dados inválidos.");
 if(input.website)throw fail("Não foi possível enviar o formulário.");
 const name=clean(input.name,2,100,"Nome"),email=clean(input.email,6,254,"E-mail").toLowerCase(),message=clean(input.message,10,2000,"Mensagem"),category=input.category;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!categories.includes(category))throw fail("Informe um e-mail e assunto válidos.");
 return {name,email,message,category};
}
const publicSelect={id:true,category:true,status:true,response:true,respondedAt:true,createdAt:true,updatedAt:true};
const staffSelect={...publicSelect,name:true,email:true,message:true,assigneeId:true,assigneeName:true,resolvedAt:true};
const trans=async(db,fn)=>{try{return await db.$transaction(fn,{isolationLevel:"Serializable"})}catch(e){if(e.code==="P2034")throw fail("Alteração simultânea. Tente novamente.",409);throw e;}};
async function create(db,input, now=new Date()){
 const data=normalize(input);const secret=crypto.randomBytes(24).toString("base64url");
 const item=await trans(db,async tx=>{
  const recent=await tx.publicContact.count({where:{email:data.email,createdAt:{gte:new Date(+now-3600000)}}});
  if(recent>=3)throw fail("Muitas solicitações. Aguarde antes de enviar novamente.",429);
  return tx.publicContact.create({data:{...data,lookupHash:digest(secret)},select:{id:true,status:true}});
 });
 return {...item,secret};
}
function validId(v){if(typeof v!=="string"||! /^[0-9a-f-]{36}$/i.test(v))throw fail("Contato não encontrado.",404);return v;}
async function lookup(db,input){
 const id=validId(input?.id),secret=input?.secret;
 if(typeof secret!=="string"||! /^[A-Za-z0-9_-]{32}$/.test(secret))throw fail("Contato não encontrado.",404);
 const item=await db.publicContact.findFirst({where:{id,lookupHash:digest(secret)},select:publicSelect});
 if(!item)throw fail("Contato não encontrado.",404);return item;
}
function enforce(staff){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);return hasStaffRole(staff,"ADMIN");}
async function activeStaff(tx,staff){const row=await tx.staffAccess.findUnique({where:{studentId:staff.studentId},select:{studentId:true,active:true,removedAt:true,roles:true,role:true,student:{select:{status:true}}}});if(!row||row.student?.status!=="ACTIVE")throw fail("Acesso não autorizado.",403);return enforce(row);}
function audit(tx,staff,action,id){return tx.staffAudit.create({data:{actorStudentId:staff.studentId,action,targetType:"PUBLIC_CONTACT",targetId:id,details:{}}});}
function access(item,actor,admin){return {...item,canEdit:item.status==="IN_PROGRESS"&&(admin||item.assigneeId===actor)};}
async function list(db,staff,query){
 const admin=enforce(staff),actor=staff.studentId,view=statuses.includes(query.status)?query.status:"OPEN";
 const where={status:view,...(!admin&&view!=="OPEN"?{assigneeId:actor}:{})};
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const [items,total]=await Promise.all([db.publicContact.findMany({where,select:staffSelect,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),db.publicContact.count({where})]);
 return {items:items.map(i=>access(i,actor,admin)),total,page,pageSize};
}
async function claim(db,staff,id){
 enforce(staff);validId(id);
 return trans(db,async tx=>{
  await activeStaff(tx,staff);
  const result=await tx.publicContact.updateMany({where:{id,status:"OPEN",assigneeId:null},data:{status:"IN_PROGRESS",assigneeId:staff.studentId,assigneeName:staff.student?.name||staff.username||"Equipe"}});
  if(result.count!==1)throw fail("Contato indisponível para assumir.",409);
  await audit(tx,staff,"CLAIM_PUBLIC_CONTACT",id);
  return tx.publicContact.findUnique({where:{id},select:staffSelect});
 });
}
async function update(db,staff,id,input){
 enforce(staff);validId(id);
 if(!input||Object.keys(input).some(k=>!["response","resolve"].includes(k))||typeof input.resolve!=="boolean")throw fail("Dados inválidos.");
 const response=clean(input.response,3,5000,"Resposta");
 return trans(db,async tx=>{
  const admin=await activeStaff(tx,staff);
  const now=new Date(), result=await tx.publicContact.updateMany({where:{id,status:"IN_PROGRESS",...(!admin?{assigneeId:staff.studentId}:{})},data:{response,respondedAt:now,...(input.resolve?{status:"RESOLVED",resolvedAt:now}:{})}});
  if(result.count!==1)throw fail("Contato indisponível para edição.",409);
  await audit(tx,staff,input.resolve?"RESOLVE_PUBLIC_CONTACT":"REPLY_PUBLIC_CONTACT",id);
  return tx.publicContact.findUnique({where:{id},select:staffSelect});
 });
}
module.exports={categories,normalize,create,lookup,list,claim,update};