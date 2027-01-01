import assert from "node:assert/strict";
import {test} from "node:test";
import {fileKind,decodeText,composeImportedText,verifyImageSignature,ESSAY_MAX_CHARS} from "./essayImport.js";
test("accept only bounded supported image and text files",()=>{
 assert.equal(fileKind({name:"redacao.JPG",size:20,type:"image/jpeg"}),"image");
 assert.equal(fileKind({name:"redacao.txt",size:20,type:"text/plain"}),"text");
 for(const bad of [{name:"a.svg",size:3,type:"image/svg+xml"},{name:"a.jpg",size:0},{name:"a.jpg",size:11*1024*1024},{name:"a.jpg",size:4,type:"text/html"}])assert.throws(()=>fileKind(bad));
});
test("plain text retains spelling, accents and paragraph breaks",()=>{
 assert.equal(decodeText(new TextEncoder().encode("A leitura\r\n\r\nos aluno estudam.")),"A leitura\n\nos aluno estudam.");
 assert.equal(decodeText(new Uint8Array([0x61,0xe7,0xe3,0x6f])),"ação");
 assert.throws(()=>decodeText(new Uint8Array([0,1,2])));
});
test("reviewed text composition preserves editor before explicit replace or append, no truncation",()=>{
 assert.equal(composeImportedText("original","os aluno","replace"),"os aluno");
 assert.equal(composeImportedText("original","os aluno","append"),"original\n\nos aluno");
 assert.throws(()=>composeImportedText("x".repeat(ESSAY_MAX_CHARS),"b","append"));
 assert.throws(()=>composeImportedText("old","  ","replace"));
});
test("image validation fails closed on unsupported signature",async()=>{
 await verifyImageSignature(new Blob([new Uint8Array([137,80,78,71,13,10,26,10])]));
 await assert.rejects(verifyImageSignature(new Blob(["<svg>"])));
});
