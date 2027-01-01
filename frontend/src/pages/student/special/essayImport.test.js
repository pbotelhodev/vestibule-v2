import assert from "node:assert/strict";
import {test} from "node:test";
import {fileKind,decodeText,composeImportedText,verifyImageSignature,ESSAY_MAX_CHARS,detectMarginColumn,isolateBlueInk,reconstructParagraphs} from "./essayImport.js";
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
test("blue ink is isolated only when distributed and clearly dominates other dark ink",()=>{
 const W=100,H=120,pixels=new Uint8ClampedArray(W*H*4).fill(255);
 function put(x,y,r,g,b){const i=(y*W+x)*4;pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;}
 for(let y=5;y<H;y+=5)for(let x=10;x<35;x++)put(x,y,35,48,95);
 for(let y=0;y<H;y+=10)for(let x=0;x<W;x++)put(x,y,190,190,190);
 const filtered=isolateBlueInk(pixels,W,H);assert.ok(filtered);assert.equal(filtered.pixels[(5*W+20)*4],0);assert.equal(filtered.pixels[(10*W+60)*4],255);
 for(let y=2;y<H;y+=3)for(let x=55;x<95;x++)put(x,y,20,20,20);
 assert.equal(isolateBlueInk(pixels,W,H),null);
});
test("image line wraps join while real indentation and blank space preserve paragraphs; TXT remains unchanged",()=>{
 const lines=[["Começo do primeiro",80,10],["continua sem enter.",30,38],["Segundo parágrafo",80,66],["continua com 2027.",30,94],["Terceiro após espaço.",30,160]].map(([text,x,y])=>({text:text+"\n",bbox:{x0:x,y0:y,x1:250,y1:y+18},words:[{text:text.split(" ")[0],bbox:{x0:x,y0:y,x1:x+20,y1:y+18}}]}));
 assert.equal(reconstructParagraphs({blocks:[{paragraphs:[{lines}]}],text:"raw"},500),"Começo do primeiro continua sem enter.\n\nSegundo parágrafo continua com 2027.\n\nTerceiro após espaço.");
 assert.equal(decodeText(new TextEncoder().encode("a\nb\n\nc")),"a\nb\n\nc");
});