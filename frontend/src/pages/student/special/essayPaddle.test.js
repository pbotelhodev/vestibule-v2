import {test} from "node:test";
import assert from "node:assert/strict";
import {paddleLines} from "./essayPaddle.js";
const line=(text,x,y,w,h)=>({text,score:0.95,poly:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
test("printed margin removed by long small aligned sequence; body text and legitimate numbers preserved",()=>{
const items=[];
for(let i=0;i<10;i++){
 items.push(line(String(i+1),25,20+i*40,15,18),line(i===0?"Em 2026, os aluno escreve.":"Texto manuscrito sem alterar nenhuma palavra.",i===0||i===5?150:80,20+i*40,800,32));
}
const r=paddleLines({image:{width:1000},items});
assert.equal(r.marginRemoved,true);
assert.ok(r.text.includes("Em 2026, os aluno escreve."));
assert.equal(r.text.split("\n\n").length,2);
assert.ok(!/\b(?:1|2|3|4|5|6|7|8|9|10)\b/.test(r.text));
});
test("same-size list numerals not filtered",()=>{
const items=[];
for(let i=0;i<10;i++){items.push(line(String(i+1),25,20+i*40,25,32),line("Item escrito pelo estudante.",80,20+i*40,800,32))}
const r=paddleLines({image:{width:1000},items});
assert.equal(r.marginRemoved,false);
assert.ok(r.text.includes("1 Item escrito"));
});
