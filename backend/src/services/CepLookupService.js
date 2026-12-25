const {normalizeAddress}=require("./ProfileAddressService");

const fail=(message,status)=>Object.assign(new Error(message),{status,statusCode:status});
const cache=new Map(),inflight=new Map();
const TTL=24*60*60*1000,MAX_CACHE=250;
function cleanCep(value){
 if(typeof value!=="string"||!/^\d{5}-?\d{3}$/.test(value))throw fail("Informe um CEP com 8 dígitos.",400);
 return value.replace("-","");
}
async function fetchAddress(cep,fetcher){
 let response,data;
 try{
  response=await fetcher("https://viacep.com.br/ws/"+cep+"/json/",{signal:AbortSignal.timeout(5000),redirect:"error",headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("provider");
  data=await response.json();
 }catch{throw fail("Consulta de CEP indisponível no momento. Você pode preencher o endereço manualmente.",503);}
 if(data?.erro===true||data?.erro==="true")throw fail("CEP não encontrado. Confira os dígitos ou preencha o endereço manualmente.",404);
 try{
  if(cleanCep(data?.cep)!==cep||!data.localidade||!data.uf)throw new Error("invalid");
  const address=normalizeAddress({zipCode:cep,street:data.logradouro||"",neighborhood:data.bairro||"",city:data.localidade,state:data.uf});
  return {zipCode:cep,street:address.street||"",neighborhood:address.neighborhood||"",city:address.city,state:address.state};
 }catch{throw fail("O serviço retornou um endereço inválido. Preencha os dados manualmente.",502);}
}
async function lookupCep(value,fetcher=globalThis.fetch,now=Date.now()){
 const cep=cleanCep(value);
 // Keep a small bounded cache of public postal geography only, never user/account data.
 const cached=cache.get(cep);
 if(cached&&cached.expiresAt>now)return {...cached.address};
 if(cached)cache.delete(cep);
 if(inflight.has(cep))return {...await inflight.get(cep)};
 const promise=fetchAddress(cep,fetcher);
 inflight.set(cep,promise);
 try{
  const address=await promise;
  if(cache.size>=MAX_CACHE)cache.delete(cache.keys().next().value);
  cache.set(cep,{address,expiresAt:now+TTL});
  return {...address};
 }finally{inflight.delete(cep);}
}
module.exports={lookupCep,cleanCep};
