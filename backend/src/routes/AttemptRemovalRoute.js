const express=require("express");
const service=require("../services/AttemptRemovalService");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const studentIdentity=require("../middlewares/attemptIdentity");
const run=fn=>async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{res.json(await fn(require("../db/prisma"),req));}
 catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}
};
const student=express.Router(),staff=express.Router();
const commercial=requireStaffRole("ADMIN","SALES"),admin=requireStaffRole("ADMIN");
student.use(studentIdentity);
student.get("/",run((db,r)=>service.studentRequests(db,r.user,r.query)));
student.post("/:id",run((db,r)=>service.studentRequest(db,r.user,r.params.id,r.body)));
staff.get("/attempt-removals",commercial,run((db,r)=>service.staffRequests(db,r.staff,r.query)));
staff.post("/attempt-removals/:id/forward",commercial,run((db,r)=>service.forwardRequest(db,r.staff,r.params.id,r.body)));
staff.post("/attempt-removals/:id/request",commercial,run((db,r)=>service.staffRequest(db,r.staff,r.params.id,r.body)));
staff.post("/attempt-removals/:id/decision",admin,run((db,r)=>service.decide(db,r.staff,r.params.id,r.body)));
staff.post("/attempt-trash/:id/archive",admin,run((db,r)=>service.directArchive(db,r.staff,r.params.id,r.body)));
staff.post("/attempt-trash/:id/restore",admin,run((db,r)=>service.restore(db,r.staff,r.params.id)));
staff.post("/attempt-trash/:id/purge",admin,run((db,r)=>service.purge(db,r.staff,r.params.id,r.body)));
module.exports={student,staff};
