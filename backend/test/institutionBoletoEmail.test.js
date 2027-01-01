const test=require("node:test"),assert=require("node:assert/strict");
const {previewBoletoEmail,sendBoletoEmail}=require("../src/services/InstitutionBoletoEmailService");
const admin={active:true,studentId:"admin",role:"ADMIN",roles:["ADMIN"]};
const env={ASAAS_ENV:"sandbox",ASAAS_API_KEY:"$aact_hmlg_fixture",ASAAS_WEBHOOK_TOKEN:"fixture-webhook-token-123456789012345",ASAAS_WEBHOOK_READY:"true",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"school",ASAAS_INSTITUTION_BOLETO_EMAIL_ENABLED:"true",ASAAS_INSTITUTION_BOLETO_EMAIL_ALLOWLIST:"school@example.invalid"};
function fixture({verified=true,failed=false}={}){
 const row={renewalId:"renew",providerPaymentId:"pay_fixture",status:"PENDING",providerStatus:"PENDING",bankSlipUrl:"https://sandbox.asaas.com/b/pdf/fixture",identificationField:"1".repeat(47),amountCents:120000n,dueDate:"2027-01-15",emailState:null};
 const school={id:"school",institutionCode:"school-fixture",email:"school@example.invalid",emailVerifiedAt:verified?new Date():null,role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const renewal={id:"renew",institutionId:"school",status:"AWAITING_PAYMENT",acceptedAt:new Date(),profile:{institution:school},documents:[]};
 const audit=[],sent=[];
 const tx={institutionRenewal:{findFirst:async()=>renewal,findUnique:async()=>renewal},institutionBoleto:{findUnique:async()=>row,updateMany:async({where,data})=>{if(Object.entries(where).some(([k,v])=>row[k]!==v))return {count:0};Object.assign(row,data);return {count:1};}},student:{findFirst:async()=>school},institutionTeamMember:{findMany:async()=>[{id:"master",email:school.email}]},institutionMemberEmailChange:{findFirst:async()=>null},staffAudit:{create:async({data})=>audit.push(data)}};
 const db={...tx,$transaction:async fn=>fn(tx)};
 const options={env,mailerReady:()=>true,mailer:async data=>{sent.push(data);if(failed)throw Error("lost");}};
 return {db,options,audit,sent,row,school};
}
const preview=f=>previewBoletoEmail(f.db,admin,"renew",f.options);
const send=(f,previewToken)=>sendBoletoEmail(f.db,admin,"renew",{confirmed:true,previewToken},f.options);
test("verified recipient, exact reviewed preview, one durable mail claim; no gateway or external mail",async()=>{
 const f=fixture(),view=await preview(f);assert.equal(view.available,true);assert.equal(view.preview.to,"school@example.invalid");assert.match(view.preview.text,/sandbox/);assert.match(view.preview.text,/15\/01\/2027/);assert.match(view.preview.text,/school-fixture\.vestibule\.com\.br\/login/);
 await assert.rejects(()=>send(f,"f".repeat(64)),{status:409});assert.equal(f.sent.length,0);
 const result=await send(f,view.preview.previewToken);assert.equal(result.sent,true);assert.equal(f.row.emailState,"SENT");assert.equal(f.audit.length,1);assert.equal(f.sent.length,1);
 assert.equal((await send(f,view.preview.previewToken)).duplicate,true);assert.equal(f.sent.length,1);
});
test("unverified email, non-admin and non-allowlisted recipient are denied",async()=>{
 const f=fixture({verified:false});assert.equal((await preview(f)).available,false);await assert.rejects(()=>send(f,"f".repeat(64)),{status:409});assert.equal(f.sent.length,0);
 await assert.rejects(()=>previewBoletoEmail(f.db,{...admin,role:"SALES",roles:["SALES"]},"renew",f.options),{status:403});
 const g=fixture();g.options={...g.options,env:{...env,ASAAS_INSTITUTION_BOLETO_EMAIL_ALLOWLIST:"other@example.invalid"}};assert.equal((await preview(g)).available,false);assert.equal(g.sent.length,0);
});
test("ambiguous provider mail result stays UNCERTAIN and is never repeated",async()=>{
 const f=fixture({failed:true}),view=await preview(f);await assert.rejects(()=>send(f,view.preview.previewToken),{status:503});assert.equal(f.row.emailState,"UNCERTAIN");await assert.rejects(()=>send(f,view.preview.previewToken),{status:409});assert.equal(f.sent.length,1);
});
