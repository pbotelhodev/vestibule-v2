const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {googlePicture,importGoogleAvatar}=require("../src/services/GoogleAvatarService");
const {createMediaStore,LIMITS,parseReference}=require("../src/services/LocalMediaService");
const {canReadMedia}=require("../src/services/MediaAccessService");
const picture="https://lh3.googleusercontent.com/a/example=s96-c";
const identity={picture,sub:"google",email:"qa@gmail.com"};
const student={id:"student",googleId:identity.sub,email:identity.email,accountScope:"PERSONAL",role:"STUDENT",status:"ACTIVE",deletedAt:null,avatarUrl:null};
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=","base64");
test("Google avatar only permits HTTPS on the provider's image CDN",()=>{
 assert.equal(googlePicture(picture),picture);
 for(const url of ["http://lh3.googleusercontent.com/a","https://lh3.googleusercontent.com.evil.example/a","https://127.0.0.1/a","https://lh3.googleusercontent.com:8443/a","https://name:pass@lh3.googleusercontent.com/a","https://lh3.googleusercontent.com/a#x","https://evil.example/a"])assert.equal(googlePicture(url),null);
});
test("Google avatar is stored locally under the student's identity and visible only via media permissions",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"vest-google-avatar-"));
 t.after(async()=>{await fs.rm(root,{recursive:true,force:true});});
 const store=createMediaStore({root});
 let row={...student};
 const db={student:{updateMany:async({where,data})=>{assert.deepEqual(where,{id:"student",email:identity.email,googleId:"google",role:"STUDENT",accountScope:"PERSONAL",status:"ACTIVE",deletedAt:null,avatarUrl:null});row={...row,...data};return {count:1};},findUnique:async()=>row}};
 const fetcher=async(url,opts)=>{assert.equal(url,picture);assert.equal(opts.redirect,"error");return new Response(png,{headers:{"content-type":"image/png"}});};
 assert.equal(await importGoogleAvatar(db,row,identity,fetcher,store),true);
 const meta=await store.lookup(parseReference(row.avatarUrl));
 assert.equal(meta.ownerId,student.id);assert.equal(meta.scope,"student");assert.deepEqual(await store.read(meta),png);
 assert.equal(await canReadMedia(db,{scope:"student",id:student.id},meta),true);
 assert.equal(await canReadMedia(db,{scope:"student",id:"other"},meta),false);
});
test("Google avatar skips manual photos, mismatched accounts and invalid images; import errors do not block login",async()=>{
 const noFetch=()=>assert.fail("must not fetch");const noWrite=()=>assert.fail("must not write");
 const db={student:{updateMany:noWrite}},store={write:noWrite};
 for(const change of [{avatarUrl:"manual"},{avatarUrl:""},{accountScope:"SCHOOL:school"},{googleId:"wrong"},{email:"wrong@gmail.com"},{role:"ADMIN"},{status:"SUSPENDED"}])assert.equal(await importGoogleAvatar(db,{...student,...change},identity,noFetch,store),false);
 for(const fetcher of [async()=>{throw Error("network");},async()=>new Response(png,{headers:{"content-type":"image/svg+xml"}}),async()=>new Response(Buffer.alloc(LIMITS.avatar+1),{headers:{"content-type":"image/png"}})])assert.equal(await importGoogleAvatar(db,student,identity,fetcher,store),false);
});
test("conditional update does not overwrite a manually uploaded avatar during import",async()=>{
 const db={student:{updateMany:async({where})=>{assert.equal(where.avatarUrl,null);return {count:0};}}};
 const saved={url:"/api/media/fake"};
 let discarded=false;
 assert.equal(await importGoogleAvatar(db,student,identity,async()=>new Response(png,{headers:{"content-type":"image/png"}}),{write:async()=>saved,discard:async value=>{assert.equal(value,saved);discarded=true;}}),false);
 assert.equal(discarded,true);
});

test("discard removes only the new matching local avatar without touching another photo",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"vest-google-avatar-discard-"));
 t.after(async()=>{await fs.rm(root,{recursive:true,force:true});});
 const store=createMediaStore({root}),dataUrl="data:image/png;base64,"+png.toString("base64");
 const existing=await store.write(dataUrl,{kind:"avatar",scope:"student",ownerId:student.id});
 const candidate=await store.write(dataUrl,{kind:"avatar",scope:"student",ownerId:student.id});
 assert.equal(await store.discard({...candidate,meta:{...candidate.meta,ownerId:"other"}}),false);
 assert.equal(await store.discard(candidate),true);
 await assert.rejects(store.lookup(candidate.meta.id),{status:404});
 assert.deepEqual(await store.read(await store.lookup(existing.meta.id)),png);
});