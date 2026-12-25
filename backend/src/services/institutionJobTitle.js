const TITLES=Object.freeze({DIRECTOR:"MANAGER",COORDINATOR:"MANAGER",SUPERVISOR:"MANAGER",TEACHER:"TEACHER"});
const LABELS=Object.freeze({DIRECTOR:"Diretor",COORDINATOR:"Coordenador",SUPERVISOR:"Supervisor",TEACHER:"Professor"});
const has=(object,key)=>Object.hasOwn(object,key);
function fail(message){return Object.assign(new Error(message),{status:400,statusCode:400});}
function validateRole(role){if(!["TEACHER","MANAGER"].includes(role))throw fail("Escolha uma função válida da equipe pedagógica.");return role;}
function roleFields(body,{oldRole=null,oldTitle=null,create=false}={}){
 const hasTitle=has(body,"jobTitle"),hasRole=has(body,"role");
 if(hasTitle){
  const title=body.jobTitle;
  if(typeof title!=="string"||!has(TITLES,title))throw fail("Escolha Diretor, Coordenador, Supervisor ou Professor.");
  const role=TITLES[title];
  if(hasRole&&validateRole(body.role)!==role)throw fail("A função não corresponde ao perfil de acesso.");
  return {role,jobTitle:title};
 }
 if(hasRole||create){
  const role=validateRole(body.role);
  if(!create&&role===oldRole)return {};
  return {role,jobTitle:role==="TEACHER"?"TEACHER":null};
 }
 return {};
}
function visibleJobTitle(member){
 if(member?.isMaster)return null;
 if(member?.role==="TEACHER")return "TEACHER";
 if(member?.role==="MANAGER"&&TITLES[member.jobTitle]==="MANAGER")return member.jobTitle;
 return null;
}
function jobLabel(member){return member?.isMaster?"Conta master":LABELS[visibleJobTitle(member)]||(member?.role==="MANAGER"?"Gestor":member?.role==="ADMIN"?"Administrador institucional":member?.role==="TEACHER"?"Professor":"Integrante");}
module.exports={TITLES,LABELS,roleFields,visibleJobTitle,jobLabel};
