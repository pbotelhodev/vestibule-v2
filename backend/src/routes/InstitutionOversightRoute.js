const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
router.get("/institutions/:id/owned-simulations/:simulationId",requireStaffRole("ADMIN"),async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{
  const db=require("../db/prisma");
  const {id,simulationId}=req.params;
  if(!id||id.length>120||!simulationId||simulationId.length>120)return res.status(400).json({message:"Identificador inválido."});
  const simulation=await db.simulation.findFirst({where:{id:simulationId,ownerInstitutionId:id,ownerInstitution:{role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null}},select:{id:true,publicId:true,title:true,description:true,subject:true,published:true,deletedAt:true,reviewStatus:true,references:true,questions:{orderBy:{order:"asc"},select:{id:true,order:true,statement:true,statementAfterImage:true,subject:true,topic:true,imageUrl:true,imageCaption:true,imageAlt:true,alternatives:{orderBy:{letter:"asc"},select:{id:true,letter:true,text:true,imageUrl:true,imageCaption:true,isCorrect:true}}}}}});
  if(!simulation)return res.status(404).json({message:"Simulado institucional não encontrado."});
  return res.json({simulation});
 }catch(e){next(e);}
});
module.exports=router;
