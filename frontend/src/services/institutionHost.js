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
