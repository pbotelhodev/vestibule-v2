const fail=message=>Object.assign(new Error(message),{status:400});
const reserved=new Set(["www","api","admin","staff","portal","login","app","mail","ftp","cdn","assets","status","help","support","checkout","student","enterprise","localhost","autodiscover","autoconfig"]);
function normalizeInstitutionSlug(value){
  if(typeof value!=="string")throw fail("Código institucional inválido.");
  const code=value.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(code)||reserved.has(code))throw fail("Use de 3 a 63 letras minúsculas, números ou hífens; não use espaços, acentos ou nomes reservados.");
  return code;
}
function institutionSlugCandidates(name){
  let tokens=String(name??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().match(/[a-z0-9]+/g)||[];
  if(tokens.length>2&&tokens[0]==="escola"&&["estadual","municipal"].includes(tokens[1]))tokens=tokens.slice(2);
  if(tokens.length>2&&tokens[0]==="e"&&tokens[1]==="e")tokens=tokens.slice(2);
  tokens=tokens.slice(-2);
  let base=tokens.join("").slice(0,63);
  if(base.length<3||reserved.has(base))base=("escola"+base).slice(0,63);
  const inverted=(tokens.slice(1).join("")+tokens[0]).slice(0,63);
  return [...new Set([base,...(tokens.length>1&&inverted.length>=3&&inverted!==base&&!reserved.has(inverted)?[inverted]:[])])];
}
async function allocateInstitutionSlug(tx,name,explicit){
  const taken=async code=>Boolean(await tx.student.findFirst({where:{role:"INSTITUTION",institutionCode:{equals:code,mode:"insensitive"}},select:{id:true}}));
  if(explicit!=null&&String(explicit).trim()!==""){
    const code=normalizeInstitutionSlug(explicit);
    if(await taken(code))throw Object.assign(new Error("Código já utilizado."),{status:409});
    return code;
  }
  const candidates=institutionSlugCandidates(name);
  for(const code of candidates)if(!await taken(code))return code;
  const base=candidates[0];
  for(let n=2;n<=1000;n++){
    const suffix=String(n),code=base.slice(0,63-suffix.length)+suffix;if(!await taken(code))return code;
  }
  throw Object.assign(new Error("Não foi possível gerar um código. Informe outro identificador."),{status:409});
}
module.exports={normalizeInstitutionSlug,institutionSlugCandidates,allocateInstitutionSlug};
