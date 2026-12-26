const bcrypt=require("bcrypt");
const {randomBytes,createHash}=require("node:crypto");
const {pagination}=require("./StaffManagementService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const termsVersion="affiliate-2026-12";
const reservedUsernames=new Set(["admin","administrator","administrador","root","staff","vestibule","suporte","support","financeiro","diretoria","smarttex"]);
const safeSelect={id:true,name:true,email:true,username:true,channels:true,description:true,status:true,createdAt:true,decidedAt:true,decisionReason:true,approvedStaffId:true,commissionBps:true};
const digest=value=>createHash("sha256").update(value).digest("hex");
function clean(value,min,max,label){
  const result=typeof value==="string"?value.trim():"";
  if(result.length<min||result.length>max||/[<>\p{Cc}\p{Cf}]/u.test(result))throw fail("Informe "+label+" válido.");
  return result;
}
function validate(body={}){
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["name","email","username","password","channels","description","adult","termsAccepted"].includes(k)))throw fail("Dados inválidos.");
  const name=clean(body.name,2,180,"um nome");
  const email=clean(body.email,5,254,"um e-mail").toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.endsWith("@staff.vestibule.invalid"))throw fail("Informe um e-mail válido.");
  const username=clean(body.username,3,64,"um usuário").toLowerCase();
  if(reservedUsernames.has(username))throw fail("Este usuário está reservado.");
  if(!/^[a-z0-9_.-]{3,64}$/.test(username))throw fail("O usuário pode conter letras, números, pontos, traços e sublinhados.");
  if(typeof body.password!=="string"||body.password.length<8||Buffer.byteLength(body.password,"utf8")>72)throw fail("A senha precisa ter pelo menos 8 caracteres e no máximo 72 bytes.");
  if(body.adult!==true||body.termsAccepted!==true)throw fail("O programa é exclusivo para maiores de 18 anos que aceitem as regras de divulgação.");
  return {name,email,username,channels:clean(body.channels,2,500,"um canal de divulgação"),description:body.description?clean(body.description,1,800,"uma descrição"):null};
}
async function transaction(db,fn){
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(error){if(["P2002","P2034"].includes(error.code))throw fail("Não foi possível concluir com estes dados. Escolha outro usuário ou tente novamente.",409);throw error;}
}
async function apply(db,body){
  const fields=validate(body);
  const passwordHash=await bcrypt.hash(body.password,12);
  const receipt=randomBytes(32).toString("base64url");
  await transaction(db,async tx=>{
    if(await tx.staffAccess.findUnique({where:{username:fields.username},select:{studentId:true}}))throw fail("Este usuário não está disponível.",409);
    await tx.affiliateApplication.create({data:{...fields,passwordHash,receiptHash:digest(receipt),termsVersion,termsAcceptedAt:new Date()},select:{id:true}});
  });
  return {status:"PENDING",receipt};
}
async function applicationStatus(db,receipt){
  if(typeof receipt!=="string"||!/^[-_A-Za-z0-9]{43}$/.test(receipt))throw fail("Código de acompanhamento inválido.");
  const found=await db.affiliateApplication.findUnique({where:{receiptHash:digest(receipt)},select:{status:true,username:true,decidedAt:true}});
  if(!found)throw fail("Código de acompanhamento inválido.",400);
  return found;
}
async function listApplications(db,query={}){
  const page=pagination(query),status=query.status||"PENDING";
  if(!["PENDING","APPROVED","REJECTED","ALL"].includes(status))throw fail("Status inválido.");
  const where={...(status==="ALL"?{}:{status}),...(page.search?{OR:["name","email","username"].map(key=>({[key]:{contains:page.search,mode:"insensitive"}}))}:{})};
  const [items,total]=await Promise.all([db.affiliateApplication.findMany({where,select:safeSelect,skip:page.skip,take:page.take,orderBy:[{createdAt:"desc"},{id:"desc"}]}),db.affiliateApplication.count({where})]);
  return {items,total,page:page.page,pageSize:page.pageSize};
}
function commission(value){
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0||value>10000)throw fail("Defina a comissão de 0 a 100%.");
  return value;
}
async function approveApplication(db,actor,id,body={}){
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>k!=="commissionBps"))throw fail("Dados inválidos.");
  const commissionBps=commission(body.commissionBps);
  return transaction(db,async tx=>{
    const application=await tx.affiliateApplication.findUnique({where:{id}});
    if(!application||application.status!=="PENDING"||!application.passwordHash)throw fail("Solicitação indisponível.",409);
    if(reservedUsernames.has(application.username))throw fail("Este usuário está reservado. Não aprove a inscrição.",409);
    if(await tx.staffAccess.findUnique({where:{username:application.username},select:{studentId:true}}))throw fail("Usuário ocupado. Resolva o conflito antes de aprovar.",409);
    // Unverified contact information must never grant access to an existing student identity.
    const student=await tx.student.create({data:{name:application.name,email:"affiliate-"+application.id+"@staff.vestibule.invalid",accountScope:"NON_STUDENT",role:"STUDENT",status:"ACTIVE",passwordHash:null},select:{id:true}});
    const suffix=(commissionBps/100).toString().replace(".","P");
    const base=(application.username.toUpperCase().replace(/[^A-Z0-9]/g,"")||"COLAB").slice(0,50);
    let promoCode;
    for(let i=0;i<32;i++){
      const candidate=base+(i?randomBytes(3).toString("hex").toUpperCase():"")+suffix;
      if(!await tx.staffAccess.findUnique({where:{promoCode:candidate},select:{studentId:true}})){promoCode=candidate;break;}
    }
    if(!promoCode)throw fail("Não foi possível gerar um cupom exclusivo. Tente novamente.",409);
    const staff=await tx.staffAccess.create({data:{studentId:student.id,active:true,role:"AFFILIATE",roles:["AFFILIATE"],username:application.username,passwordHash:application.passwordHash,displayName:application.name,contactEmail:application.email,promoCode,commissionBps},select:{studentId:true,promoCode:true,username:true}});
    const updated=await tx.affiliateApplication.updateMany({where:{id,status:"PENDING"},data:{status:"APPROVED",decidedAt:new Date(),decidedBy:actor,approvedStaffId:student.id,commissionBps,passwordHash:null}});
    if(updated.count!==1)throw fail("Solicitação já analisada.",409);
    await tx.staffAudit.create({data:{actorStudentId:actor,action:"APPROVE_AFFILIATE_APPLICATION",targetType:"AFFILIATE_APPLICATION",targetId:id,details:{staffId:student.id,commissionBps,promoCode}}});
    return {status:"APPROVED",...staff,commissionBps};
  });
}
async function rejectApplication(db,actor,id,body={}){
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>k!=="reason"))throw fail("Dados inválidos.");
  const reason=clean(body.reason,3,500,"um motivo");
  return transaction(db,async tx=>{
    const updated=await tx.affiliateApplication.updateMany({where:{id,status:"PENDING"},data:{status:"REJECTED",decidedAt:new Date(),decidedBy:actor,decisionReason:reason,passwordHash:null}});
    if(updated.count!==1)throw fail("Solicitação indisponível.",409);
    await tx.staffAudit.create({data:{actorStudentId:actor,action:"REJECT_AFFILIATE_APPLICATION",targetType:"AFFILIATE_APPLICATION",targetId:id,details:{reason}}});
    return {status:"REJECTED"};
  });
}
module.exports={apply,applicationStatus,listApplications,approveApplication,rejectApplication,validate,termsVersion};
