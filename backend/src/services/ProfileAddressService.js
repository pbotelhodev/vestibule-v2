const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const LIMITS={zipCode:9,street:160,number:20,complement:120,neighborhood:100,city:100,state:2};
const states=new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
function normalizeAddress(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!Object.hasOwn(LIMITS,k)))throw fail("Endereço inválido.");
 const address={};
 for(const [key,max] of Object.entries(LIMITS)){
  const v=input[key];if(v==null||v==="")continue;
  if(typeof v!=="string"||/[<>\p{Cc}\p{Cf}]/u.test(v))throw fail("Confira os dados do endereço.");
  const value=v.trim().replace(/\s+/g," ");if(!value)continue;
  if(value.length>max)throw fail("Confira os dados do endereço.");
  if(key==="zipCode"){if(!/^\d{5}-?\d{3}$/.test(value))throw fail("Informe um CEP válido.");address[key]=value.replace(/\D/g,"");}
  else if(key==="state"){if(!states.has(value.toUpperCase()))throw fail("Selecione uma UF válida.");address[key]=value.toUpperCase();}
  else address[key]=value;
 }
 return Object.keys(address).length?address:null;
}
function identity(scope,actor){
 if(scope==="student"&&actor?.role==="STUDENT"&&actor.status==="ACTIVE"&&actor.id)return {model:"studentAddress",ownerId:actor.id};
 if(scope==="staff"&&actor?.active===true&&!actor.removedAt&&actor.studentId)return {model:"staffAddress",ownerId:actor.studentId};
 if(scope==="institution"&&actor?.active===true&&["ADMIN","MANAGER","TEACHER"].includes(actor.role)&&actor.id&&actor.institutionId)return {model:"institutionMemberAddress",ownerId:actor.id};
 throw fail("Acesso não autorizado.",403);
}
async function getOwn(db,scope,actor){const {model,ownerId}=identity(scope,actor);const row=await db[model].findUnique({where:{ownerId},select:{data:true}});return {address:row?.data&&Object.keys(row.data).length?row.data:null};}
async function saveOwn(db,scope,actor,input){const {model,ownerId}=identity(scope,actor),address=normalizeAddress(input);if(scope==="student")return db.$transaction(tx=>require("./SharedStudentProfileService").syncAddress(tx,ownerId,address),{isolationLevel:"Serializable"});if(!address){await db[model].deleteMany({where:{ownerId}});return {address:null};}const row=await db[model].upsert({where:{ownerId},create:{ownerId,data:address},update:{data:address},select:{data:true}});return {address:row.data};}
module.exports={normalizeAddress,getOwn,saveOwn};
