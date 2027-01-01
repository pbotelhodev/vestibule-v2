const {getInstitutionSession}=require("../services/InstitutionPortalAuthService");
function createInstitutionIdentity(db,{allowTemporary=false}={}){
 return async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{
   const value=typeof req.get==="function"?req.get("authorization"):req.headers?.authorization;
   const token=(value||"").match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
   const session=await getInstitutionSession(db,token);
   if(!session||req.tenantCode&&session.institution.institutionCode?.toLowerCase()!==req.tenantCode)return res.status(401).json({message:"Sessão da instituição inválida ou expirada."});
   if(session.member.mustChangePassword===true&&!allowTemporary)return res.status(403).json({message:"Altere a senha temporaria antes de continuar.",code:"PASSWORD_CHANGE_REQUIRED"}); req.institutionSessionId=session.id;req.member=session.member;req.institution=session.institution;
   req.institutionContract=session.contract;req.institutionPermissions=session.permissions;
   return next();
  }catch(error){return next(error);}
 };
}
const institutionIdentity=(req,res,next)=>createInstitutionIdentity(require("../db/prisma"))(req,res,next);
const requireInstitutionRole=(...roles)=>(req,res,next)=>req.member?.active===true&&req.institution?.status==="ACTIVE"&&req.member.institutionId===req.institution.id&&roles.includes(req.member.role)?next():res.status(403).json({message:"Você não tem permissão para esta operação."});
const passwordChangeIdentity=(req,res,next)=>createInstitutionIdentity(require("../db/prisma"),{allowTemporary:true})(req,res,next); module.exports={institutionIdentity,passwordChangeIdentity,requireInstitutionRole,createInstitutionIdentity};
