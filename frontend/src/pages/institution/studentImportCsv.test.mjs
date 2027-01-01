import {test} from "node:test";
import assert from "node:assert/strict";
import {parseStudentCsv,readStudentCsv,credentialsCsv,importTemplate} from "./studentImportCsv.mjs";

test("CSV Excel template, BOM, semicolon and comma, quotes and escaped quotes",()=>{
 assert.match(importTemplate,/^\uFEFFnome;email;apelido;telefone;turma/);
 assert.deepEqual(parseStudentCsv('\uFEFFnome;email;apelido;telefone;turma\r\n"João; Silva";JOAO@example.invalid;"J""ota";(31) 99999-1111;3º A\r\n;;;;\r\n'),[{line:2,name:"João; Silva",email:"JOAO@example.invalid",nickname:'J"ota',phone:"(31) 99999-1111",className:"3º A"}]);
 assert.deepEqual(parseStudentCsv('nome,email\nAna,ana@example.invalid'),[{line:2,name:"Ana",email:"ana@example.invalid"}]);
});
test("CSV validation rejects invalid columns, unexpected password, incomplete rows and size limit",async()=>{
 for(const bad of ["nome;email;senha\nAna;a@b.c;12345678","nome;email\nAna","nome;email\n\"Ana;a@b.c","nome;email\n","nome;nome;email\nAna;Ana;a@b.c"])assert.throws(()=>parseStudentCsv(bad));
 assert.throws(()=>parseStudentCsv("nome;email\n"+Array.from({length:501},(_,i)=>"Ana;ana"+i+"@example.invalid").join("\n")),/500/);
 await assert.rejects(readStudentCsv({name:"alunos.xlsx",size:200}),/CSV/);
 await assert.rejects(readStudentCsv({name:"alunos.csv",size:1048577}),/1 MB/);
});
test("credential export includes only created rows, escapes CSV formulas and keeps generated passwords exact",()=>{
 const csv=credentialsCsv([{status:"created",name:"=SOMA(1;2)",email:"a@example.invalid",initialPassword:"Vb_xyz"},{status:"invalid",name:"Old",email:"old@example.invalid",initialPassword:"old"}]);
 assert.ok(csv.includes('"\'=SOMA(1;2)"'));assert.ok(csv.includes('"Vb_xyz"'));assert.ok(!csv.includes("old@example.invalid"));
});
