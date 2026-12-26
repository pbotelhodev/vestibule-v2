const test=require("node:test");
const assert=require("node:assert/strict");
const {calculateRanking,isRankingAvatarVisible}=require("../src/services/studentRanking");
const {readRankingAvatar,readMedia}=require("../src/services/MediaAccessService");

const id="12345678-1234-4234-8234-123456789abc";
const url="/api/media/"+id;
const viewer={scope:"student",id:"viewer",student:{role:"STUDENT",status:"ACTIVE"}};
const attempt=studentId=>({studentId,simulationId:"exam",answers:[{alternative:{isCorrect:true}}]});
const row=(id,avatarUrl)=>({id,name:"Test Student",avatarUrl,role:"STUDENT",status:"ACTIVE"});
function fakeDb(users,attempts){
 return {
  staffAudit:{findMany:async()=>[]},
  attempt:{findMany:async ({where})=>{
   assert.equal(where.institutionId,null);assert.equal(where.simulation.ownerInstitutionId,null);assert.equal(where.deletedAt,null);
   return attempts;
  }},
  student:{findMany:async ({where,select})=>{
   assert.equal(where.role,"STUDENT");assert.equal(where.status,"ACTIVE");
   assert.equal(select.avatarUrl,true);assert.equal(select.email,undefined);
   return users.filter(user=>where.id.in.includes(user.id)&&user.role==="STUDENT"&&user.status==="ACTIVE");
  },findUnique:async ({where})=>users.find(user=>user.id===where.id)}
 };
}
const media={kind:"avatar",scope:"student",ownerId:"owner",id,tenantId:null,relatedId:null,mime:"image/png"};
const fixtureStore=meta=>({lookup:async()=>meta,read:async()=>Buffer.from("avatar")});

test("ranking reveals managed avatar references only, no identity or arbitrary URLs",()=>{
 const result=calculateRanking([row("a",url),row("b","https://example.org/private"),row("c",null)],["a","b","c"].map(attempt),"a");
 assert.deepEqual(result.ranking.map(e=>e.avatarUrl),[url,null,null]);
 for(const entry of result.ranking)assert.equal(entry.studentId,undefined);
});
test("only currently ranked owner may be read, general media endpoint is unchanged",async()=>{
 const owner=row("owner",url),db=fakeDb([owner],[attempt("owner")]);
 assert.equal(await isRankingAvatarVisible(db,"viewer","owner",url),true);
 assert.equal(String((await readRankingAvatar(db,viewer,id,fixtureStore(media))).buffer),"avatar");
 await assert.rejects(readMedia(db,viewer,id,undefined,fixtureStore(media)),{status:404});
 await assert.rejects(readRankingAvatar(db,viewer,id,fixtureStore({...media,kind:"exam"})),{status:404});
 await assert.rejects(readRankingAvatar(db,{scope:"staff",id:"staff"},id,fixtureStore(media)),{status:404});
 const stale=fakeDb([{...owner,avatarUrl:null}],[attempt("owner")]);
 await assert.rejects(readRankingAvatar(stale,viewer,id,fixtureStore(media)),{status:404});
 const unranked=fakeDb([owner,row("other",url)],[attempt("other")]);
 await assert.rejects(readRankingAvatar(unranked,viewer,id,fixtureStore(media)),{status:404});
 const inactive=fakeDb([{...owner,status:"SUSPENDED"}],[attempt("owner")]);
 await assert.rejects(readRankingAvatar(inactive,viewer,id,fixtureStore(media)),{status:404});
});
test("outside displayed top 100 is not visible unless viewer's own entry",async()=>{
 const users=Array.from({length:100},(_,i)=>row("a"+String(i).padStart(3,"0"),null)).concat(row("owner",url));
 const db=fakeDb(users,users.map(user=>attempt(user.id)));
 assert.equal(await isRankingAvatarVisible(db,"viewer","owner",url),false);
 assert.equal(await isRankingAvatarVisible(db,"owner","owner",url),true);
});
