const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const {createMediaStore,decodeImage,parseReference,validateSimulationMedia,validateMediaReference}=require("../src/services/LocalMediaService");
const {canReadMedia,readMedia,uploadMedia,clearMedia,actorFromRequest}=require("../src/services/MediaAccessService");
const {createMediaRouter}=require("../src/routes/MediaRoute");
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
const dataUrl="data:image/png;base64,"+png;
const scope=(ownerId="teacher",tenantId="school-a")=>({kind:"exam",scope:"institution",ownerId,tenantId});
const actor=(role="MANAGER",tenantId="school-a",id="manager")=>({scope:"institution",id,tenantId,member:{id,role,subjects:["MATEMATICA"]}});
const staff=(role="ADMIN",id="staff-a")=>({scope:"staff",id,staff:{studentId:id,active:true,roles:[role]}});
const student=(id="student-a")=>({scope:"student",id,student:{id,role:"STUDENT",status:"ACTIVE",institutionCode:"school-a-code",studentType:"INSTITUTIONAL"}});
const contract=()=>({planStatus:"ACTIVE",planStartsAt:new Date(Date.now()-60000),planEndsAt:new Date(Date.now()+60000),moduleIds:["simulados","simulados_proprios"]});
async function workspace(t){
 const tmp=path.resolve(os.tmpdir()),root=await fs.mkdtemp(path.join(tmp,"vestibule-media-test-"));
 t.after(async()=>{
  const relative=path.relative(tmp,root);
  assert.ok(relative.startsWith("vestibule-media-test-")&&!relative.includes(path.sep));
  await fs.rm(root,{recursive:true,force:true});
 });
 return {root,store:createMediaStore({root})};
}
test("raster upload validates dimensions, canonical base64, signature, maximum and forbidden types",()=>{
 const image=decodeImage(dataUrl,"avatar");
 assert.equal(image.mime,"image/png");assert.equal(image.width,1);assert.equal(image.height,1);
 assert.throws(()=>decodeImage("data:image/svg+xml;base64,PHN2Zz4=","avatar"),{status:400});
 assert.throws(()=>decodeImage("data:image/jpeg;base64,"+png,"avatar"),{status:400});
 assert.throws(()=>decodeImage("data:image/png;base64,AAAA","avatar"),{status:400});
 assert.throws(()=>decodeImage(dataUrl.slice(0,-2),"avatar"),{status:400});
 assert.throws(()=>decodeImage("data:image/png;base64,"+"A".repeat(1100000),"evidence"),{status:413});
 const wide=Buffer.from(png,"base64");wide.writeUInt32BE(20000,16);
 assert.throws(()=>decodeImage("data:image/png;base64,"+wide.toString("base64"),"exam"),{status:400});
});
test("institutional logos require square dimensions, other uploads retain their aspect ratios",async t=>{
 const {store}=await workspace(t);
 const rectangular=Buffer.from(png,"base64");rectangular.writeUInt32BE(2,16);
 const rectangle="data:image/png;base64,"+rectangular.toString("base64");
 assert.equal(decodeImage(dataUrl,"logo").width,1);
 assert.throws(()=>decodeImage(rectangle,"logo"),{status:400});
 assert.equal(decodeImage(rectangle,"exam").width,2);
 assert.equal(decodeImage(rectangle,"avatar").height,1);
 await assert.rejects(store.write(rectangle,{kind:"logo",scope:"institution",ownerId:"manager",tenantId:"school-a"}),{status:400});
 const valid=await store.write(dataUrl,{kind:"logo",scope:"institution",ownerId:"manager",tenantId:"school-a"});
 assert.equal(valid.meta.width,valid.meta.height);
});
test("master profile photo is the school logo and personal avatar changes are forbidden",async()=>{
 const master={...actor("ADMIN"),member:{...actor("ADMIN").member,isMaster:true}};
 await assert.rejects(uploadMedia({},master,"avatar",dataUrl,{}),{status:403});
 await assert.rejects(clearMedia({},master,"avatar"),{status:403});
});
test("persistent opaque files and metadata stay in typed folders; reject traversal and symlink root",async t=>{
 const {root,store}=await workspace(t);
 const saved=await store.write(dataUrl,scope());
 assert.match(saved.url,/^\/api\/media\/[a-f0-9-]{36}$/);
 const found=await createMediaStore({root}).lookup(parseReference(saved.url));
 assert.deepEqual(await store.read(found),Buffer.from(png,"base64"));
 assert.equal(found.ownerId,"teacher");assert.equal(found.tenantId,"school-a");
 assert.ok((await fs.readdir(path.join(root,"assessments","institutions"))).includes(found.id+".png"));
 assert.ok((await fs.readdir(path.join(root,"metadata"))).includes(found.id+".json"));
 await assert.rejects(store.lookup("../metadata"),{status:404});
 await assert.rejects(store.lookup("00000000-0000-0000-0000-000000000000"),{status:404});
 const target=path.join(root,"unsafe-target");await fs.mkdir(target);
 const link=path.join(root,"unsafe-link");
 try{await fs.symlink(target,link,process.platform==="win32"?"junction":"dir");}
 catch(e){if(["EPERM","EACCES","ENOSYS"].includes(e.code))return;throw e;}
 await assert.rejects(createMediaStore({root:link}).write(dataUrl,scope()),{status:503});
});
test("exam payload validation prevents mixing private school media with other tenants or profile photos",async t=>{
 const {store}=await workspace(t);
 const own=await store.write(dataUrl,scope());
 const avatar=await store.write(dataUrl,{kind:"avatar",scope:"student",ownerId:"student"});
 const global=await store.write(dataUrl,{kind:"exam",scope:"staff",ownerId:"content"});
 const exam={questions:[{imageUrl:own.url,alternatives:[{imageUrl:own.url}]}],references:[{imageUrl:own.url}]};
 await validateSimulationMedia(exam,"school-a",store);
 await assert.rejects(validateSimulationMedia(exam,"school-b",store),{status:403});
 await assert.rejects(validateSimulationMedia(exam,null,store),{status:403});
 await validateSimulationMedia({references:[{imageUrl:global.url}]},null,store);
 await assert.rejects(validateSimulationMedia({questions:[{imageUrl:avatar.url}]},"school-a",store),{status:403});
 await assert.rejects(validateMediaReference(avatar.url,{kind:"logo",tenantId:"school-a"},store),{status:403});
});
test("manager/teacher see only their tenant exam drafts, and student result authorizes only a referenced image on their own attempt",async t=>{
 const {store}=await workspace(t);
 const saved=await store.write(dataUrl,scope());
 const sim={id:"exam-a",publicId:"pub-a",ownerInstitutionId:"school-a",references:[{imageUrl:saved.url}],questions:[]};
 const db={simulation:{findFirst:async()=>sim},attempt:{findFirst:async({where})=>where.studentId==="student-a"?{id:"attempt-a"}:null}};
 assert.equal(await canReadMedia(db,actor(),saved.meta),true);
 assert.equal(await canReadMedia(db,actor("MANAGER","school-b"),saved.meta),false);
 assert.equal(await canReadMedia(db,actor("TEACHER","school-a","teacher"),saved.meta),true);
 assert.equal(await canReadMedia(db,actor("TEACHER","school-a","other-teacher"),saved.meta),false);
 assert.equal(await canReadMedia(db,staff(),saved.meta),false);
 assert.equal(await canReadMedia(db,staff("ADMIN"),saved.meta,"pub-a"),true);
 assert.equal(await canReadMedia(db,staff("CONTENT"),saved.meta,"pub-a"),false);
 assert.equal(await canReadMedia(db,staff("SALES"),saved.meta,"pub-a"),false);
 assert.equal(await canReadMedia(db,student(),saved.meta),false);
 assert.deepEqual((await readMedia(db,student(),saved.meta.id,"pub-a",store)).buffer,Buffer.from(png,"base64"));
 sim.ownerInstitutionId="school-b";
 assert.equal(await canReadMedia(db,staff("ADMIN"),saved.meta,"pub-a"),false);
 await assert.rejects(readMedia(db,student(),saved.meta.id,"pub-a",store),{status:404});
 sim.ownerInstitutionId="school-a";sim.references=[];
 assert.equal(await canReadMedia(db,staff("ADMIN"),saved.meta,"pub-a"),false);
 await assert.rejects(readMedia(db,student(),saved.meta.id,"pub-a",store),{status:404});
});
test("profile and logo uploads persist own account, prevent other access, respect active school membership and allow clearing",async t=>{
 const {store}=await workspace(t);
 let profile={...contract()},account={id:"student-a",...student().student,avatarUrl:null};
 const db={
  student:{update:async({where,data})=>{assert.equal(where.id,"student-a");Object.assign(account,data);return account;},findUnique:async()=>account},
  institutionProfile:{upsert:async({where,update})=>{assert.equal(where.institutionId,"school-a");Object.assign(profile,update);return profile;},findUnique:async()=>profile,updateMany:async({data})=>{Object.assign(profile,data);return {count:1};}},
  institutionMembershipRequest:{findFirst:async({where})=>where.studentId==="student-a"&&where.institutionId==="school-a"?{id:"approval"}:null}
 };
 const av=await uploadMedia(db,student(),"avatar",dataUrl,store);
 assert.equal(account.avatarUrl,av.url);
 const avMeta=await store.lookup(parseReference(av.url));
 assert.equal(await canReadMedia(db,student(),avMeta),true);
 assert.equal(await canReadMedia(db,student("student-b"),avMeta),false);
 assert.equal(await canReadMedia(db,actor(),avMeta),true);
 await clearMedia(db,student(),"avatar");
 assert.equal(account.avatarUrl,null);assert.equal(await canReadMedia(db,student(),avMeta),false);
 const logo=await uploadMedia(db,actor(),"logo",dataUrl,store);
 assert.equal(profile.logoUrl,logo.url);
 const logoMeta=await store.lookup(parseReference(logo.url));
 assert.equal(await canReadMedia(db,student(),logoMeta),true);
 assert.equal(await canReadMedia(db,student("student-b"),logoMeta),false);
 assert.equal(await canReadMedia(db,actor("MANAGER","school-b"),logoMeta),false);
 profile.planStatus="ENDED";
 assert.equal(await canReadMedia(db,student(),logoMeta),false);
 await clearMedia(db,actor(),"logo");assert.equal(profile.logoUrl,null);
 await assert.rejects(uploadMedia(db,actor("TEACHER"),"logo",dataUrl,store),{status:403});
 await assert.rejects(uploadMedia(db,actor(),"exam",dataUrl,store),{status:403});
 await assert.rejects(uploadMedia(db,staff("SALES"),"exam",dataUrl,store),{status:403});
});
test("refund evidence is readable only if attached to the actual request by its assigned support staff or admin",async t=>{
 const {store}=await workspace(t);
 const evidence=await store.write(dataUrl,{kind:"evidence",scope:"staff",ownerId:"sales-a",relatedId:"ticket-a"});
 const row={evidence:[{url:evidence.url}],ticket:{assigneeId:"sales-a",status:"IN_PROGRESS"},previousReview:null};
 const db={refundRequest:{findUnique:async()=>row}};
 assert.equal(await canReadMedia(db,staff("SALES","sales-a"),evidence.meta),true);
 assert.equal(await canReadMedia(db,staff("SALES","sales-b"),evidence.meta),false);
 row.ticket.status="RESOLVED";assert.equal(await canReadMedia(db,staff("SALES","sales-a"),evidence.meta),false);row.ticket.status="IN_PROGRESS";
 assert.equal(await canReadMedia(db,staff("ADMIN","admin"),evidence.meta),true);
 assert.equal(await canReadMedia(db,student(),evidence.meta),false);
 row.previousReview={evidence:row.evidence};row.evidence=[];
 assert.equal(await canReadMedia(db,staff("ADMIN","admin"),evidence.meta),true);
 row.previousReview=null;
 assert.equal(await canReadMedia(db,staff("ADMIN","admin"),evidence.meta),false);
});
test("media router places identity before JSON upload parser and never exposes a public directory",()=>{
 const guard=(req,res,next)=>next();
 const router=createMediaRouter("staff",{db:{},identity:guard,store:{}});
 assert.equal(router.stack[0].handle,guard);
 const routes=router.stack.filter(r=>r.route).map(r=>r.route.path);
 assert.deepEqual(routes,["/avatar","/avatar","/exam","/:id"]);
 assert.throws(()=>actorFromRequest("institution",{member:{id:"a",institutionId:"one"},institution:{id:"two"}}),{status:401});
});

test("question bank previews only images from approved same-school questions in assigned subjects",async()=>{
 const meta={kind:"exam",scope:"institution",tenantId:"school-a",ownerId:"colleague",id:"bank-image"};
 const profile={...contract(),moduleIds:[...contract().moduleIds,"questoes"]};
 const teacher=actor("TEACHER","school-a","another");
 let available=true;
 const db={institutionProfile:{findUnique:async()=>profile},simulation:{findFirst:async({where,select})=>{
  if(where.createdByInstitutionMemberId)return null;
  assert.equal(where.ownerInstitutionId,"school-a");assert.equal(where.reviewStatus,"APPROVED");assert.equal(where.published,true);
  assert.deepEqual(select.questions.where.subject.in,["MATEMATICA"]);
  return {questions:available?[{order:2,imageUrl:"/api/media/bank-image",alternatives:[]}]:[],references:[{from:3,to:4,imageUrl:"/api/media/blocked-note"}]};
 }}};
 assert.equal(await canReadMedia(db,teacher,meta,"source"),true);
 assert.equal(await canReadMedia(db,teacher,{...meta,id:"blocked-note"},"source"),false);
 assert.equal(await canReadMedia(db,{...teacher,tenantId:"school-b"},meta,"source"),false);
 profile.moduleIds=contract().moduleIds;
 assert.equal(await canReadMedia(db,teacher,meta,"source"),false);
 profile.moduleIds.push("questoes");available=false;
 assert.equal(await canReadMedia(db,teacher,meta,"source"),false);
});
test("explicitly removing a scoped student avatar records opt-out, staff retain null",async()=>{
 const data=[];
 const db={student:{update:async({data:row})=>data.push(row)},staffAccess:{update:async({data:row})=>data.push(row)}};
 assert.deepEqual(await clearMedia(db,{scope:"student",id:"personal",student:{accountScope:"PERSONAL"}},"avatar"),{url:null});
 assert.deepEqual(await clearMedia(db,{scope:"student",id:"school",student:{accountScope:"SCHOOL:abc"}},"avatar"),{url:null});
 assert.deepEqual(await clearMedia(db,{scope:"staff",id:"staff"},"avatar"),{url:null});
 assert.deepEqual(data,[{avatarUrl:""},{avatarUrl:""},{avatarUrl:null}]);
});