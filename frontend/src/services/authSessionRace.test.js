import test from "node:test";
import assert from "node:assert/strict";
import {shouldExpireSession} from "./authSession.js";

test("a delayed unauthorized response from the previous session cannot clear the new login",()=>{
  assert.equal(shouldExpireSession({status:401,url:"/auth/me",authorization:"Bearer old-token",currentToken:"new-token"}),false);
  assert.equal(shouldExpireSession({status:401,url:"/auth/me",authorization:"Bearer new-token",currentToken:"new-token"}),true);
  assert.equal(shouldExpireSession({status:401,url:"/auth/me",authorization:undefined,currentToken:"new-token"}),false);
});
test("OAuth credential and account selection failures do not invalidate unrelated sessions",()=>{
 for(const url of ["/auth/login","/auth/google/start","/auth/google/exchange","/auth/google/complete","/auth/select-account"]){
  assert.equal(shouldExpireSession({status:401,url,authorization:"Bearer current",currentToken:"current"}),false);
 }
 assert.equal(shouldExpireSession({status:403,url:"/auth/me",authorization:"Bearer current",currentToken:"current"}),false);
});