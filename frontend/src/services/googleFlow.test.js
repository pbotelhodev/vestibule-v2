import test from "node:test";
import assert from "node:assert/strict";
import {GOOGLE_FLOW_KEY,hasGoogleCallback,readGoogleCallback,googleFlowContext} from "./googleFlow.js";

test("signup returns from the registered login callback with its original checkout destination",()=>{
 const flow={mode:"signup",destination:"/checkout/premium",verifier:"verifier",state:"signed-state"};
 const storage={getItem:key=>{assert.equal(key,GOOGLE_FLOW_KEY);return JSON.stringify(flow);}};
 const callback=readGoogleCallback("?code=google-code&state=signed-state",storage);
 assert.deepEqual(callback,{saved:flow,code:"google-code",state:"signed-state",error:null});
 assert.deepEqual(googleFlowContext(callback,"login"),{signup:true,destination:"/checkout/premium"});
});

test("ordinary login and signup keep separate labels and safe destinations",()=>{
 assert.equal(hasGoogleCallback("?returnTo=%2Fcheckout%2Fpro"),false);
 assert.equal(readGoogleCallback("",{getItem:()=>{throw Error("must not read storage");}}),null);
 assert.deepEqual(googleFlowContext(null,"signup","/checkout/pro"),{signup:true,destination:"/checkout/pro"});
 assert.deepEqual(googleFlowContext(null,"login"),{signup:false,destination:"/student/dashboard"});
 assert.deepEqual(googleFlowContext({saved:{mode:"signup",destination:"https://other.example"}},"login"),{signup:true,destination:"/student/dashboard"});
});

test("cancelled or malformed callback can return to a safe sign-in flow",()=>{
 const callback=readGoogleCallback("?error=access_denied&state=state",{getItem:()=>"{bad json"});
 assert.equal(callback.error,"access_denied");
 assert.equal(callback.saved,null);
 assert.deepEqual(googleFlowContext(callback,"login"),{signup:false,destination:"/student/dashboard"});
});
