const {test}=require("node:test"),assert=require("node:assert/strict");
const {credentialEmailHtml}=require("../src/services/CredentialEmailTemplate");
const {sendTransactional}=require("../src/services/TransactionalMailService");
const token="a".repeat(64);
test("credential email uses brand, accessible CTA and correct secure single-use link",()=>{
 for(const [kind,fragment,path,ttl] of [["VERIFY","verify-email","recuperar","24 horas"],["RESET","password-reset","recuperar","30 minutos"],["CURRENT","current","trocar-email","30 minutos"],["NEW","new","trocar-email","30 minutos"]]){
  const url="https://colegioteste.vestibule.com.br/credenciais/"+path+"#"+fragment+":"+token;
  const html=credentialEmailHtml({kind,link:url});
  assert.match(html,/<html lang="pt-BR">/);assert.ok(html.includes("https://vestibule.com.br/boot-logo.png"));assert.ok(html.includes(ttl));assert.ok(html.includes('href="'+url+'"'));assert.ok(html.includes("apenas uma vez"));
  assert.ok(!html.includes("<script"));assert.ok(!html.includes("http://"));
 }
 assert.throws(()=>credentialEmailHtml({kind:"VERIFY",link:"https://vestibule.com.br.evil.test/credenciais/recuperar#verify-email:"+token}),/Link inválido/);
 assert.throws(()=>credentialEmailHtml({kind:"VERIFY",link:"javascript:alert(1)"}),/Link inválido/);
});
test("mail provider gets plain-text fallback and HTML in a single send",async()=>{
 const original=global.fetch;let calls=0;
 global.fetch=async(url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(url,"https://api.resend.com/emails");assert.equal(body.text,"plain");assert.equal(body.html,"<p>HTML</p>");assert.deepEqual(body.to,["test@example.invalid"]);return{ok:true};};
 try{await sendTransactional({to:"test@example.invalid",subject:"test",text:"plain",html:"<p>HTML</p>"},{apiKey:"fake",from:"test@example.invalid",origin:"https://vestibule.com.br"});assert.equal(calls,1);}finally{global.fetch=original;}
});