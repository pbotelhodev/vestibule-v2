import test from "node:test";
import assert from "node:assert/strict";
import {institutionMemberDisplayName} from "./institutionTheme.js";
test("prefixos profissionais são apresentados sem alterar ou duplicar o nome",()=>{
 for(const [jobTitle,prefix] of [["DIRECTOR","Dir."],["COORDINATOR","Coord."],["SUPERVISOR","Sup."],["TEACHER","Prof."]]){
  const member={name:"Nome Fictício",jobTitle,role:jobTitle==="TEACHER"?"TEACHER":"MANAGER"};
  assert.equal(institutionMemberDisplayName(member),prefix+" Nome Fictício");
  assert.equal(member.name,"Nome Fictício");
  assert.equal(institutionMemberDisplayName({...member,name:prefix+" Nome Fictício"}),prefix+" Nome Fictício");
 }
 assert.equal(institutionMemberDisplayName({name:"Conta master",role:"ADMIN",isMaster:true}),"Master");
 assert.equal(institutionMemberDisplayName({name:"Pessoa",role:"MANAGER"}),"Pessoa");
});
