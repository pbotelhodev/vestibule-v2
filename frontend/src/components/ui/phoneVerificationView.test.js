import {test} from "node:test";
import assert from "node:assert/strict";
import {phoneVerificationView} from "./phoneVerificationView.js";

test("unavailable SMS keeps known unverified status, without verification action",()=>{
 assert.deepEqual(phoneVerificationView({available:false,verified:false,phone:"31999990000"}),{available:false,verified:false,label:"Não verificado"});
 assert.deepEqual(phoneVerificationView({available:false,verified:true,phone:"31999990000"}),{available:false,verified:true,label:"Verificado"});
});
test("available SMS allows verification without claiming ownership",()=>{
 assert.deepEqual(phoneVerificationView({available:true,verified:false}),{available:true,verified:false,label:"Não verificado"});
 assert.deepEqual(phoneVerificationView({available:true,verified:true}),{available:true,verified:true,label:"Verificado"});
});
test("unknown malformed or failed status exposes no CTA or fabricated badge",()=>{
 for(const status of [null,undefined,{}, {available:"true",verified:"true"}])assert.deepEqual(phoneVerificationView(status),{available:false,verified:false,label:""});
});
