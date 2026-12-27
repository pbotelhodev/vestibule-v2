import test from "node:test";
import assert from "node:assert/strict";
import {fitImageScale,nextImageScale} from "./examImageZoom.js";
test("fit uses both viewport dimensions and never upscales",()=>{
 assert.equal(fitImageScale(1200,800,360,600),.3);
 assert.equal(fitImageScale(400,1000,1300,500),.5);
 assert.equal(fitImageScale(100,100,800,800),1);
 assert.equal(fitImageScale(0,100,800,800),1);
});
test("zoom changes smoothly without going below fit or above 400%",()=>{
 assert.ok(Math.abs(nextImageScale(.3,1,.3)-.45)<1e-9);
 assert.equal(nextImageScale(.3,-1,.3),.3);
 assert.equal(nextImageScale(3,1,.3),4);
 assert.equal(nextImageScale(1,-1,.3),2/3);
});