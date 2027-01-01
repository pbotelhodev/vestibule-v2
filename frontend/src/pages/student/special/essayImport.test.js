import assert from "node:assert/strict";
import {test} from "node:test";
import {fileKind,decodeText,composeImportedText,verifyImageSignature,ESSAY_MAX_CHARS,detectMarginColumn} from "./essayImport.js";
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

test("detects a smaller aligned printed margin column without deleting numerals in written body",()=>{
 const make=(n,i,{small=true,x=34,next=74}={})=>({words:[{text:n+")",bbox:{x0:x,y0:100+i*37,x1:x+19,y1:100+i*37+(small?14:24)}},{text:"2027",bbox:{x0:next,y0:94+i*37,x1:next+60,y1:118+i*37}}]});
 const numbered=Array.from({length:27},(_,i)=>make(i+1,i));
 const blocks=lines=>[{paragraphs:[{lines}]}];
 const found=detectMarginColumn(blocks(numbered),1055);
 assert.ok(found.matched>=20);assert.ok(found.cut>=53&&found.cut<74);
 assert.equal(detectMarginColumn(blocks(numbered.slice(0,5)),1055),null);
 assert.equal(detectMarginColumn(blocks(Array.from({length:12},(_,i)=>make(i+1,i,{small:false}))),1055),null);
 assert.equal(detectMarginColumn(blocks(Array.from({length:12},(_,i)=>make(2020+i,i))),1055),null);
 assert.equal(detectMarginColumn(blocks(Array.from({length:12},(_,i)=>make(i*4+1,i))),1055),null);
 assert.equal(detectMarginColumn(blocks(Array.from({length:12},(_,i)=>make(i+1,i,{x:400,next:450}))),1055),null);
});