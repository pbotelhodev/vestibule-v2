const {pagination,actualStudentWhere}=require("./StaffManagementService");
const {hasStaffRole}=require("./staffRoles");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const statuses=["OPEN","IN_PROGRESS","RESOLVED"];
const priorities=["LOW","NORMAL","HIGH"];
const subjects={OR:[actualStudentWhere,{role:"INSTITUTION"}]};
const select={
  id:true,subjectId:true,title:true,description:true,status:true,priority:true,
  createdBy:true,updatedBy:true,createdAt:true,updatedAt:true,assigneeId:true,assignedAt:true,assigneeNameSnapshot:true,reopenedAt:true,reopenedReason:true,
  assignee:{select:{studentId:true,username:true,student:{select:{name:true}}}},
  subject:{select:{id:true,name:true,email:true,role:true}}
};
const bodyFields=(body,allowed)=>{
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(key=>!allowed.includes(key)))throw fail("Dados inválidos.");
  return body;
};
const textField=(value,label,min,max)=>{
  const text=typeof value==="string"?value.trim().replace(/\r\n?/g,"\n"):"";
  if(text.length<min||text.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text))throw fail(label+" deve ter entre "+min+" e "+max+" caracteres.");
  return text;
};
function idValue(value){
  if(typeof value!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(value))throw fail("Identificador inválido.");
  return value;
}
function enumValue(value,values,label){
  if(!values.includes(value))throw fail(label+" inválido.");
  return value;
}
const access=role=>{if(!["ADMIN","SALES"].includes(role))throw fail("Acesso não autorizado.",403);};
const audit=(tx,actor,action,id,details)=>tx.staffAudit.create({
  data:{actorStudentId:actor,action,targetType:"SUPPORT_TICKET",targetId:id,details}
});
const transact=async(db,fn)=>{
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(error){
    if(error.code==="P2034")throw fail("Alteração concorrente. Tente novamente.",409);
    if(error.code==="P2025"||error.code==="P2003")throw fail("Registro não encontrado.",404);
    throw error;
  }
};
const present=(item,actor)=>({...item,canEdit:item.status==="IN_PROGRESS"&&!!actor&&item.assigneeId===actor});
async function activeAgent(tx,actor){
  const staff=await tx.staffAccess.findUnique({where:{studentId:actor},select:{active:true,removedAt:true,role:true,roles:true,student:{select:{status:true,name:true}}}});
  if(!staff?.active||staff.removedAt||staff.student?.status!=="ACTIVE"||!hasStaffRole(staff,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);
  return staff;
}
async function listSupport(db,query={},role="ADMIN",actor=null){
  access(role);
  const p=pagination(query);
  const where={subject:{is:subjects}};
  if(query.status!=null&&query.status!=="")where.status=enumValue(query.status,statuses,"Status");
  if(query.subjectId!=null&&query.subjectId!=="")where.subjectId=idValue(query.subjectId);
  if(p.search){
    const contains={contains:p.search,mode:"insensitive"};
    where.OR=[{title:contains},{description:contains},{subject:{is:{OR:[{name:contains},{email:contains}]}}}];
  }
  const [items,total]=await Promise.all([
    db.supportTicket.findMany({where,select,skip:p.skip,take:p.take,orderBy:[{updatedAt:"desc"},{id:"asc"}]}),
    db.supportTicket.count({where})
  ]);
  return {items:items.map(item=>present(item,actor)),total,page:p.page,pageSize:p.pageSize};
}
async function createSupport(db,actor,input,role="ADMIN"){
  access(role);
  const body=bodyFields(input,["subjectId","title","description","priority"]);
  const subjectId=idValue(body.subjectId);
  const title=textField(body.title,"Título",3,160);
  const description=textField(body.description,"Descrição",3,5000);
  const priority=enumValue(body.priority??"NORMAL",priorities,"Prioridade");
  return transact(db,async tx=>{
    const subject=await tx.student.findFirst({where:{id:subjectId,...subjects},select:{id:true,role:true}});
    if(!subject)throw fail("Estudante ou instituição não encontrada.",404);
    const item=await tx.supportTicket.create({data:{subjectId,title,description,priority,status:"OPEN",createdBy:actor,updatedBy:actor},select});
    await audit(tx,actor,"CREATE_SUPPORT_TICKET",item.id,{subjectId,status:item.status,priority:item.priority});
    return item;
  });
}
async function claimSupport(db,actor,id,role="ADMIN"){
  access(role);idValue(id);
  return transact(db,async tx=>{
    const agent=await activeAgent(tx,actor);
    const current=await tx.supportTicket.findFirst({where:{id,subject:{is:subjects}},select:{id:true,subjectId:true,status:true,assigneeId:true}});
    if(!current)throw fail("Chamado não encontrado.",404);
    if(current.status!=="OPEN"||current.assigneeId)throw fail("Este chamado já foi assumido ou concluído. Atualize a fila.",409);
    const result=await tx.supportTicket.updateMany({where:{id,status:"OPEN",assigneeId:null},data:{status:"IN_PROGRESS",assigneeId:actor,assignedAt:new Date(),assigneeNameSnapshot:agent.student?.name||null,updatedBy:actor}});
    if(result.count!==1)throw fail("Outro colaborador assumiu este chamado. Atualize a fila.",409);
    const item=await tx.supportTicket.findUnique({where:{id},select});
    await audit(tx,actor,"CLAIM_SUPPORT_TICKET",id,{subjectId:current.subjectId,assigneeId:actor});
    return present(item,actor);
  });
}
async function updateSupport(db,actor,id,input,role="ADMIN"){
  access(role);
  idValue(id);
  const body=bodyFields(input,["title","description","status","priority"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  const data={updatedBy:actor};
  if(Object.hasOwn(body,"title"))data.title=textField(body.title,"Título",3,160);
  if(Object.hasOwn(body,"description"))data.description=textField(body.description,"Descrição",3,5000);
  if(Object.hasOwn(body,"status"))data.status=enumValue(body.status,statuses,"Status");
  if(Object.hasOwn(body,"priority"))data.priority=enumValue(body.priority,priorities,"Prioridade");
  return transact(db,async tx=>{
    const current=await tx.supportTicket.findFirst({where:{id,subject:{is:subjects}},select:{id:true,subjectId:true,status:true,priority:true,assigneeId:true}});
    if(!current)throw fail("Chamado não encontrado.",404);
    if(current.status!=="IN_PROGRESS"||current.assigneeId!==actor)throw fail("Somente o responsável pode editar um chamado pendente.",403);
    await activeAgent(tx,actor);
    if(data.status==="OPEN"){data.assigneeId=null;data.assignedAt=null;data.assigneeNameSnapshot=null;}
    const item=await tx.supportTicket.update({where:{id},data,select});
    await audit(tx,actor,"UPDATE_SUPPORT_TICKET",id,{subjectId:current.subjectId,fields:Object.keys(body),before:{status:current.status,priority:current.priority},after:{status:item.status,priority:item.priority}});
    return present(item,actor);
  });
}
module.exports={listSupport,createSupport,claimSupport,updateSupport};
