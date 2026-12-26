import {test} from "node:test";
import assert from "node:assert/strict";
import {embeddedInstitutionGrant,SESSION_BRIDGE_READY,SESSION_BRIDGE_REQUEST,SESSION_BRIDGE_RESULT,validInstitutionGrant} from "./institutionSessionExchange.js";

test("accepts only exact origin, frame and tenant and removes the frame after a reply",async()=>{
 const previousWindow=globalThis.window,previousDocument=globalThis.document,previousLocation=globalThis.location;
 const listeners=new Set(),messages=[];
 const source={postMessage:(value,origin)=>messages.push({value,origin})};
 let removed=false,attached=false;
 const frame={contentWindow:source,setAttribute(){},remove(){removed=true;}};
 globalThis.location={hostname:"colegiofoco.vestibule.com.br",port:""};
 globalThis.window={addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)};
 globalThis.document={createElement:()=>frame,body:{appendChild:()=>{attached=true;}}};
 try{
  const pending=embeddedInstitutionGrant("colegiofoco",{timeout:1000});
  const emit=(data,origin="https://vestibule.com.br",sender=source)=>[...listeners].forEach(fn=>fn({data,origin,source:sender}));
  const grant="a".repeat(64);
  assert.equal(attached,true);
  assert.equal(frame.hidden,true);
  assert.match(frame.src,/modo=incorporado/);
  emit({type:SESSION_BRIDGE_READY,code:"colegiofoco"},"https://other.example");
  emit({type:SESSION_BRIDGE_READY,code:"colegiofoco"},"https://vestibule.com.br",{});
  emit({type:SESSION_BRIDGE_READY,code:"other"});
  assert.equal(messages.length,0);
  emit({type:SESSION_BRIDGE_READY,code:"colegiofoco"});
  assert.deepEqual(messages,[{value:{type:SESSION_BRIDGE_REQUEST,code:"colegiofoco"},origin:"https://vestibule.com.br"}]);
  emit({type:SESSION_BRIDGE_RESULT,code:"other",grant});
  emit({type:SESSION_BRIDGE_RESULT,code:"colegiofoco",grant},"https://other.example");
  assert.equal(removed,false);
  emit({type:SESSION_BRIDGE_RESULT,code:"colegiofoco",grant});
  assert.equal(await pending,grant);
  assert.equal(removed,true);assert.equal(listeners.size,0);
  const controller=new AbortController();removed=false;
  const aborted=embeddedInstitutionGrant("colegiofoco",{signal:controller.signal});
  controller.abort();
  assert.equal(await aborted,null);assert.equal(removed,true);assert.equal(listeners.size,0);
  assert.equal(validInstitutionGrant("not-a-grant"),false);
 }finally{globalThis.window=previousWindow;globalThis.document=previousDocument;globalThis.location=previousLocation;}
});
