import test from "node:test";
import assert from "node:assert/strict";
import {adMaxBytes,adFileTypes,isAdRatio16by9,adDimensions,safeAdvertisingDestination} from "./advertisingMedia.js";
test("image and video limits match server; display ratio accepts HD and rejects square",()=>{
 assert.equal(adMaxBytes("image/png"),5*1024*1024);assert.equal(adMaxBytes("video/mp4"),12*1024*1024);
 assert.ok(adFileTypes.includes("video/webm"));assert.ok(!adFileTypes.includes("image/svg+xml"));
 assert.ok(isAdRatio16by9(1280,720));assert.ok(isAdRatio16by9(1920,1080));assert.equal(isAdRatio16by9(1080,1080),false);assert.equal(isAdRatio16by9(16,0),false);
 assert.deepEqual(adDimensions({currentTarget:{videoWidth:1280,videoHeight:720}}),{width:1280,height:720});
});
test("click destinations allow canonical sites and reject unsafe URLs",()=>{
 assert.equal(safeAdvertisingDestination("https://vestibule.com.br/planos").pathname,"/planos");
 assert.equal(safeAdvertisingDestination("https://vestibule.com.br/enterprise").pathname,"/enterprise");
 for(const value of ["javascript:alert(1)","data:text/html,abc","http://example.com","https://localhost.local","https://127.0.0.1","https://[::1]","https://user:pass@vestibule.com.br","https://vestibule.com.br:444","https://school.internal"])assert.equal(safeAdvertisingDestination(value),null);
 assert.equal(safeAdvertisingDestination("https://example.com/campanha").href,"https://example.com/campanha");
});
