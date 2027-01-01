const {createHash,timingSafeEqual}=require("node:crypto");
const {hasStaffRole}=require("./staffRoles");
const {normalizeInstitutionSlug}=require("./institutionSlug");
const {normalizeEmail}=require("./InstitutionPortalAuthService");
const {mailConfig,sendTransactional}=require("./TransactionalMailService");
const {boletoPublic}=require("./InstitutionBoletoService");
const {config:asaasConfig}=require("./AsaasClient");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const digest=value=>createHash("sha256").update(value).digest("hex");
const admin=staff=>{if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador.",403);return staff.studentId;};
const amount=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const money=cents=>amount.format(cents/100);
const isoDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):"";
const canMail=(env,to)=>env.ASAAS_ENV==="sandbox"&&env.ASAAS_INSTITUTION_BOLETO_EMAIL_ENABLED==="true"&&String(env.ASAAS_INSTITUTION_BOLETO_EMAIL_ALLOWLIST||"").split(",").map(x=>x.trim().toLowerCase()).includes(to);
async function details(db,staff,id,{env=process.env,mailerReady=()=>{try{mailConfig();return true;}catch{return false;}}}={}){
 admin(staff);
 const view=await boletoPublic(db,staff,id,{env});
 const boleto=view.boleto;
 if(!boleto||boleto.status!=="PENDING"||!boleto.bankSlipUrl||!boleto.identificationField)return {available:false,reason:"Emita e confira primeiro o boleto no sandbox autorizado.",preview:null};
 const record=await db.institutionBoleto.findUnique({where:{renewalId:id},select:{renewalId:true,providerPaymentId:true,emailState:true,emailRecipient:true}});
 const renewal=await db.institutionRenewal.findUnique({where:{id},select:{institutionId:true,status:true}});
 if(!record||!renewal||renewal.status!=="AWAITING_PAYMENT")return {available:false,reason:"A proposta não está aguardando pagamento.",preview:null};
 const school=await db.student.findFirst({where:{id:renewal.institutionId,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true,institutionCode:true,email:true,emailVerifiedAt:true}});
 if(!school)return {available:false,reason:"Instituição indisponível.",preview:null};
 const masters=await db.institutionTeamMember.findMany({where:{institutionId:school.id,role:"ADMIN",isMaster:true,active:true,mustChangePassword:false},select:{id:true,email:true},take:2});
 if(masters.length!==1||!masters[0].email)return {available:false,reason:"Conta master ativa e e-mail confirmado são necessários.",preview:null};
 let to,code;try{to=normalizeEmail(masters[0].email);code=normalizeInstitutionSlug(school.institutionCode);}catch{return {available:false,reason:"Endereço de e-mail ou código institucional inválido.",preview:null};}
 const verified=Boolean(school.emailVerifiedAt&&String(school.email).trim().toLowerCase()===to)||Boolean(await db.institutionMemberEmailChange.findFirst({where:{institutionId:school.id,memberId:masters[0].id,newEmail:{equals:to,mode:"insensitive"},completedAt:{not:null}},select:{id:true}}));
 const link="https://"+code+".vestibule.com.br/login";
 const subject="Vestibule | Boleto institucional de homologação";
 const text="Olá!\n\nA proposta institucional foi aceita. O boleto abaixo é exclusivamente de HOMOLOGAÇÃO (sandbox), não é uma cobrança real e não deve ser pago.\n\nValor previsto: "+money(boleto.amountCents)+"\nVencimento: "+isoDate(boleto.dueDate)+"\nBoleto de teste: "+boleto.bankSlipUrl+"\n\nConsulte o contrato e os documentos de pagamento após entrar no portal institucional: "+link+"\n\nEste e-mail não é uma nota fiscal.";
 const preview={to,subject,text,previewToken:digest(JSON.stringify([id,record.providerPaymentId,to,subject,text]))};
 const reason=!asaasConfig(renewal.institutionId,env).enabled?"Boleto fora do sandbox autorizado.":record.emailState?"O envio já foi solicitado. Não será duplicado.":!verified?"O endereço da conta master ainda não foi confirmado.":!canMail(env,to)?"Envio de boleto de teste desativado para este destinatário.":!mailerReady()?"Envio transacional de e-mail indisponível.":null;
 return {available:!reason,reason,preview,record};
}
async function previewBoletoEmail(db,staff,id,options){
 const {record,...view}=await details(db,staff,id,options);return view;
}
async function sendBoletoEmail(db,staff,id,input,{env=process.env,mailerReady,mailer=sendTransactional,now=new Date()}={}){
 const actor=admin(staff);
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["confirmed","previewToken"].includes(k))||input.confirmed!==true||typeof input.previewToken!=="string"||!/^[a-f0-9]{64}$/.test(input.previewToken))throw fail("Confirme a prévia do e-mail.");
 // Recompute and claim within one DB transaction so neither recipient nor
 // proposal can be changed between approval of the preview and the claim.
 const claimed=await db.$transaction(async tx=>{
  const current=await details(tx,staff,id,{env,mailerReady});
  if(current.record?.emailState==="SENT")return {duplicate:true};
  if(!current.available||!current.preview)throw fail(current.reason||"Envio indisponível.",409);
  if(!timingSafeEqual(Buffer.from(input.previewToken,"hex"),Buffer.from(current.preview.previewToken,"hex")))throw fail("A prévia mudou. Confira novamente.",409);
  const updated=await tx.institutionBoleto.updateMany({where:{renewalId:id,status:"PENDING",emailState:null,providerPaymentId:current.record.providerPaymentId},data:{emailState:"SENDING",emailClaimedAt:now,emailRecipient:current.preview.to}});
  if(updated.count!==1)throw fail("O envio já foi solicitado. Confira a situação.",409);
  return {preview:current.preview};
 },{isolationLevel:"Serializable"});
 if(claimed.duplicate)return {sent:true,duplicate:true};
 try{await mailer({to:claimed.preview.to,subject:claimed.preview.subject,text:claimed.preview.text});}
 catch{
  // Lost/failed response is never automatically retried; keep the durable
  // claim and ask the admin to verify delivery manually.
  await db.institutionBoleto.updateMany({where:{renewalId:id,emailState:"SENDING"},data:{emailState:"UNCERTAIN"}});
  throw fail("O envio não pôde ser confirmado. Confira a entrega antes de qualquer nova operação.",503);
 }
 await db.$transaction(async tx=>{
  const saved=await tx.institutionBoleto.updateMany({where:{renewalId:id,emailState:"SENDING"},data:{emailState:"SENT",emailSentAt:now}});
  if(saved.count!==1)throw fail("Não foi possível confirmar o registro do envio.",409);
  await tx.staffAudit.create({data:{actorStudentId:actor,action:"INSTITUTION_BOLETO_SANDBOX_EMAIL_SENT",targetType:"INSTITUTION_RENEWAL",targetId:id,details:{environment:"sandbox"}}});
 },{isolationLevel:"Serializable"});
 return {sent:true,duplicate:false};
}
module.exports={previewBoletoEmail,sendBoletoEmail};