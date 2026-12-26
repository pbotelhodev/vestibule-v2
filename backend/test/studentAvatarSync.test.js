const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {syncStudentAvatar}=require("../src/services/StudentAvatarSyncService");
const {createMediaStore,parseReference}=require("../src/services/LocalMediaService");
const {canReadMedia}=require("../src/services/MediaAccessService");
const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
const base={email:"qa@gmail.com",role:"STUDENT",status:"ACTIVE",deletedAt:null,googleId:null,emailVerifiedAt:new Date(),passwordHash:"hash",avatarUrl:null};
const profile=(id,accountScope,extra={})=>({...base,id,accountScope,...(accountScope.startsWith("SCHOOL:")?{studentType:"INSTITUTIONAL",institutionCode:accountScope.slice(7).replace(/[^a-z0-9-]/gi,"a")+"-school"}:{}),...extra});
function mock(rows){
 const institutions=rows.filter(r=>r.accountScope.startsWith("SCHOOL:")).map(r=>({id:r.accountScope.slice(7),name:r.id,institutionCode:r.institutionCode,role:"INSTITUTION",status:"ACTIVE",deletedAt:null}));
 const db={institutionMembershipRequest:{findFirst:async({where})=>rows.some(r=>r.id===where.studentId&&r.accountScope==="SCHOOL:"+where.institutionId&&!r.pending&&where.status==="APPROVED")?{id:"member"}:null},student:{findFirst:async({where})=>institutions.find(i=>i.id===where.id),findUnique:async({where})=>rows.find(r=>r.id===where.id),findMany:async({where})=>where.role==="INSTITUTION"?institutions.filter(i=>i.institutionCode===where.institutionCode.equals):rows,updateMany:async({where,data})=>{const row=rows.find(r=>Object.entries(where).every(([k,v])=>r[k]===v));if(!row)return {count:0};Object.assign(row,data);return {count:1};}}};
 db.$transaction=async fn=>fn(db);
 return db;
}
async function setup(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"vest-avatar-sync-"));
 t.after(async()=>{await fs.rm(root,{recursive:true,force:true});});
 return createMediaStore({root});
}
test("fills verified sibling only, creates independently authorized photo and leaves unrelated profiles unchanged",async t=>{
 const store=await setup(t),source=profile("p","PERSONAL",{googleId:"google"}),target=profile("s","SCHOOL:one");
 source.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:source.id})).url;
 const skipped=[profile("bad","SCHOOL:two",{emailVerifiedAt:null,passwordHash:"different"}),profile("conflict","SCHOOL:three",{googleId:"another"}),profile("inactive","SCHOOL:four",{status:"SUSPENDED"}),profile("deleted","SCHOOL:five",{deletedAt:new Date()}),profile("optout","SCHOOL:six",{avatarUrl:""}),profile("manual","SCHOOL:seven",{avatarUrl:"manual"}),profile("other","SCHOOL:eight",{email:"other@gmail.com"})];
 const db=mock([source,target,...skipped]);
 assert.equal(await syncStudentAvatar(db,source.id,{store}),1);
 assert.notEqual(source.avatarUrl,target.avatarUrl);
 const meta=await store.lookup(parseReference(target.avatarUrl));
 assert.equal(meta.ownerId,target.id);
 assert.equal(await canReadMedia(db,{scope:"student",id:target.id},meta),true);
 assert.equal(await canReadMedia(db,{scope:"student",id:source.id},meta),false);
 assert.deepEqual(skipped.map(r=>r.avatarUrl),[null,null,null,null,"","manual",null]);
 assert.equal(await syncStudentAvatar(db,source.id,{store}),0);
});
test("fills individual from existing verified school photo; explicit replacement and removal propagate, stale request doesn't",async t=>{
 const store=await setup(t),source=profile("p","PERSONAL",{emailVerifiedAt:null}),school=profile("s","SCHOOL:one",{emailVerifiedAt:null});
 school.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:school.id})).url;
 const db=mock([source,school]);
 assert.equal(await syncStudentAvatar(db,source.id,{store}),1);
 const previous=source.avatarUrl;
 school.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:school.id})).url;
 assert.equal(await syncStudentAvatar(db,school.id,{store,mode:"replace",expectedAvatarUrl:school.avatarUrl}),1);
 assert.notEqual(source.avatarUrl,previous);
 const old=school.avatarUrl;school.avatarUrl="";
 assert.equal(await syncStudentAvatar(db,school.id,{store,mode:"replace",expectedAvatarUrl:old}),0);
 assert.equal(await syncStudentAvatar(db,school.id,{store,mode:"replace",expectedAvatarUrl:""}),1);
 assert.equal(source.avatarUrl,"");
});
test("rejects avatar reference owned by another profile or a conflicting identity bridge",async t=>{
 const store=await setup(t),source=profile("p","PERSONAL"),target=profile("s","SCHOOL:one"),db=mock([source,target]);
 source.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:"other"})).url;
 assert.equal(await syncStudentAvatar(db,source.id,{store}),0);
 source.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:source.id})).url;
 const first=profile("one","SCHOOL:2",{googleId:"a"}),second=profile("two","SCHOOL:3",{googleId:"b"});
 assert.equal(await syncStudentAvatar(mock([source,target,first,second]),source.id,{store}),0);
 assert.equal(target.avatarUrl,null);
});

test("pending, unlinked and revoked-in-transaction school memberships cannot receive personal avatar",async t=>{
 const store=await setup(t),source=profile("p","PERSONAL"),pending=profile("pending","SCHOOL:pending",{pending:true}),unlinked=profile("unlinked","SCHOOL:unlinked",{studentType:"INDIVIDUAL",institutionCode:null}),revoked=profile("revoked","SCHOOL:revoked");
 source.avatarUrl=(await store.write(png,{kind:"avatar",scope:"student",ownerId:source.id})).url;
 const db=mock([source,pending,unlinked,revoked]);db.$transaction=async fn=>{revoked.pending=true;return fn(db);};
 assert.equal(await syncStudentAvatar(db,source.id,{store}),0);
 assert.equal(await syncStudentAvatar(db,pending.id,{store}),0);
 assert.equal(pending.avatarUrl,null);assert.equal(unlinked.avatarUrl,null);assert.equal(revoked.avatarUrl,null);
});
test("verified Google owner can initialize an approved school-only avatar, but not an unlinked school",async t=>{
 const {importGoogleAvatar}=require("../src/services/GoogleAvatarService");
 const store=await setup(t),source=profile("s","SCHOOL:approved",{googleId:"google"}),pending=profile("pending","SCHOOL:pending",{googleId:"google",pending:true});
 const identity={email:source.email,sub:"google",picture:"https://lh3.googleusercontent.com/a/valid=s96-c"};
 const fetcher=async()=>new Response(Buffer.from(png.split(",")[1],"base64"),{headers:{"content-type":"image/png"}});
 assert.equal(await importGoogleAvatar(mock([source]),source,identity,fetcher,store),true);
 assert.equal((await store.lookup(parseReference(source.avatarUrl))).ownerId,source.id);
 assert.equal(await importGoogleAvatar(mock([pending]),pending,identity,()=>assert.fail("must not fetch"),store),false);
 const revoked=profile("revoked","SCHOOL:revoked",{googleId:"google"}),db=mock([revoked]);db.$transaction=async fn=>{revoked.pending=true;return fn(db);};
 assert.equal(await importGoogleAvatar(db,revoked,identity,fetcher,store),false);
 assert.equal(revoked.avatarUrl,null);
});