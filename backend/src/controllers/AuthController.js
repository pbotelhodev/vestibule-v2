const { registerStudent, loginStudent, selectAccount, logoutStudent, serializeStudent, updateStudent, changePassword, joinInstitution, cancelInstitution } = require("../services/UserService");

function handleError(res, error) {
  if (!error.statusCode) console.error("Erro de autenticação:", error.code || error.name);
  const message = error.statusCode ? error.message : "Não foi possível concluir a operação.";
  res.set("Cache-Control","no-store");
  return res.status(error.statusCode || 500).json({ message, ...(error.accountAccess?{accountAccess:error.accountAccess}:{}),...(error.schoolCode?{schoolCode:error.schoolCode}:{}) });
}
exports.register = async (req, res) => {
  try { const student = await registerStudent(req.tenantCode?{...req.body,institutionCode:req.tenantCode}:req.body); return res.status(201).json({ student }); }
  catch (error) { return handleError(res, error); }
};
exports.login = async (req, res) => {
  try { res.set('Cache-Control','no-store');return res.json(await loginStudent(req.body,req.tenantCode)); }
  catch (error) { return handleError(res, error); }
};
exports.selectAccount=async(req,res)=>{res.set('Cache-Control','no-store');try{return res.json(await selectAccount(req.body,req.tenantCode));}catch(e){return handleError(res,e);}};
exports.institutionAccounts=async(req,res)=>{
 res.set("Cache-Control","no-store");
 try {if(req.tenantCode)return res.status(403).json({message:"Acesse sua conta individual."});return res.json({items:await require("../services/StudentAccountScopes").institutionAccounts(require("../db/prisma"),req.user)});}
 catch(error){return handleError(res,error);}
};
exports.institutionSessionGrant=async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(req.tenantCode)return res.status(403).json({message:"Acesse sua conta individual."});return res.json(await require("../services/StudentAccountScopes").institutionSessionGrant(require("../db/prisma"),req.user,req.body));}
 catch(error){return handleError(res,error);}
};
exports.requestInstitutionAccount=async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(req.tenantCode)return res.status(403).json({message:"Acesse sua conta individual."});const result=await require("../services/SchoolProfileRequestService").requestSchoolProfile(require("../db/prisma"),req.user,req.body);return res.status(result.created?201:200).json(result);}
 catch(error){return handleError(res,error);}
};
exports.completeSchoolProfile=async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{return res.json(await require("../services/SchoolProfileRequestService").completeSchoolProfile(require("../db/prisma"),req.user,req.tenantCode,req.body));}
 catch(error){return handleError(res,error);}
};
exports.me = async (req, res) => {
  try { return res.json({ student: await serializeStudent(req.user) }); }
  catch (error) { return handleError(res, error); }
};
exports.logout = async (req, res) => {
  try { await logoutStudent(req.sessionId); return res.status(204).end(); }
  catch (error) { return handleError(res, error); }
};
exports.update = async (req, res) => {
  try { return res.json({ student: await updateStudent(req.user.id, req.body) }); }
  catch (error) { return handleError(res, error); }
};
exports.changePassword = async (req,res) => {
 try { await changePassword(req.user.id,req.body); return res.status(204).end(); }
 catch (error) { return handleError(res,error); }
};

exports.joinInstitution = async (req, res) => {
  try { if(req.tenantCode&&require("../services/institutionHost").tenantMismatch(req.tenantCode,req.body?.code))return res.status(400).json({message:"Utilize o código desta instituição."});return res.json({ student: await joinInstitution(req.user.id, req.body) }); }
  catch (error) { return handleError(res, error); }
};
exports.openAccessTicket = async (req,res)=>{
  res.set("Cache-Control","no-store");
  try { const ticket=await require("../services/AccountAccessSupportService").openAccessTicket(require("../db/prisma"),req.body);return res.status(ticket.existing?200:201).json(ticket); }
  catch(error){return handleError(res,error);}
};

exports.cancelInstitution=async(req,res)=>{try{return res.json({student:await cancelInstitution(req.user.id,req.params.id)});}catch(e){return handleError(res,e);}};
