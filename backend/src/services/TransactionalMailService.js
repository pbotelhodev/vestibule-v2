const {normalizeInstitutionSlug}=require("./institutionSlug");
const fail=(message,status=503)=>Object.assign(new Error(message),{status,statusCode:status});
function mailConfig(){
 const apiKey=process.env.RESEND_API_KEY?.trim(),from=process.env.EMAIL_FROM?.trim();
 let origin;try{const url=new URL(process.env.APP_PUBLIC_URL);if(url.protocol==="https:"&&!url.username&&!url.password&&url.origin==="https://vestibule.com.br")origin=url.origin;}catch{}
 if(!apiKey||!from||!origin||/[\r\n]/.test(from))throw fail("O envio seguro de e-mails está indisponível no momento. Entre em contato com o suporte.");
 return {apiKey,from,origin};
}
function accountLink(config,{code,fragment,path="/credenciais/recuperar"}){
 const origin=code?"https://"+normalizeInstitutionSlug(code)+".vestibule.com.br":config.origin;
 if(!/^#[a-z-]+:[a-f0-9]{64}$/.test(fragment))throw fail("Link inválido.",400);
 return origin+path+fragment;
}
async function sendTransactional({to,subject,text,html},config=mailConfig()){
 try {
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.apiKey,"Content-Type":"application/json"},body:JSON.stringify({from:config.from,to:[to],subject,text,...(html?{html}:{})}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error("Mail provider refused");
 }catch{throw fail("Não foi possível enviar o e-mail. Tente novamente mais tarde.");}
}
module.exports={mailConfig,accountLink,sendTransactional};
