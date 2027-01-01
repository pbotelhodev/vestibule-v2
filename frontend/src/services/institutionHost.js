const reserved=new Set(["www","api","admin","staff","portal","login","app","mail","ftp","cdn","assets","status","help","support","checkout","student","enterprise","localhost","autodiscover","autoconfig"]);
export function tenantFromHostname(hostname,dev=false){
 const host=String(hostname??"").toLowerCase();
 const suffix=host.endsWith(".vestibule.com.br")?".vestibule.com.br":dev&&host.endsWith(".localhost")?".localhost":null;
 if(!suffix)return null;
 const code=host.slice(0,-suffix.length);
 return /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(code)&&!reserved.has(code)?code:null;
}
export const currentTenantCode=()=>tenantFromHostname(window.location.hostname,import.meta.env.DEV);
export const tenantUrl=code=>tenantFromHostname(String(code)+".vestibule.com.br")===code?"https://"+code+".vestibule.com.br":null;

export function institutionPageUrl(code,path="/",location=globalThis.location,dev=import.meta.env?.DEV){
 const slug=String(code??"").trim().toLowerCase();
 if(!tenantUrl(slug)||!/^\/(?:aluno(?:\/|$)|instituicao(?:\/|$)|login$|signup$|$)/.test(path)||path.includes("\\")||Array.from(path).some(ch=>ch.charCodeAt(0)<32))return null;
 const local=dev&&(["localhost","127.0.0.1","[::1]"].includes(location?.hostname)||location?.hostname?.endsWith(".localhost"));
 const canonical=path==="/"||path==="/instituicao/login"?"/login":path;
 return (local?"http://"+slug+".localhost:"+(location.port||"5173"):"https://"+slug+".vestibule.com.br")+canonical;
}
// Backend recognizes institutional dev origins exclusively on port 5173.
export function institutionLoginDisclosureUrl(code,location=globalThis.location){
 return institutionPageUrl(code,"/login",{hostname:location?.hostname,port:"5173"},true);
}
export function mainSiteUrl(path="/",location=globalThis.location,dev=import.meta.env?.DEV){
 const local=dev&&(["localhost","127.0.0.1","[::1]"].includes(location?.hostname)||location?.hostname?.endsWith(".localhost"));
 return (local?"http://localhost:"+(location.port||"5173"):"https://vestibule.com.br")+path;
}

export function institutionShortName(name){return String(name??"").trim().split(/\s+/).slice(-2).join(" ");}

/** Redirect the public alias before rendering; never redirect school tenants. */
export function publicAliasCanonicalUrl(href){
 try{
  const url=new URL(href);
  if(url.hostname!=="www.vestibule.com.br"||!["https:","http:"].includes(url.protocol))return null;
  url.protocol="https:";url.hostname="vestibule.com.br";url.port="";
  url.username="";url.password="";
  return url.href;
 }catch{return null;}
}
/** Same school, one official login URL; retain OAuth handoffs and query strings. */
export function institutionLoginCanonicalUrl(href,dev=import.meta.env?.DEV){
 try{
  const url=new URL(href);
  if(!tenantFromHostname(url.hostname,dev)||!["/","/instituicao/login","/instituicao/login/","/login/"].includes(url.pathname))return null;
  url.pathname="/login";return url.href;
 }catch{return null;}
}