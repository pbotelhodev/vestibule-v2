import test from "node:test";
import assert from "node:assert/strict";
import {responseCategories,responseTemplates,searchResponses,validateCustomResponse,loadCustomResponses} from "./staffResponses.js";
test("curated content covers every category and has unique titles, plaintext and validation guidance",()=>{
 assert.equal(new Set(responseTemplates.map(x=>x.id)).size,responseTemplates.length);
 assert.ok(responseTemplates.length>=25);
 for(const name of responseCategories)assert.ok(responseTemplates.some(x=>x.category===name));
 for(const item of responseTemplates){assert.ok(item.text.length&&item.title.length&&item.check.length);assert.doesNotMatch(item.text,/<script|passwordHash|sandbox:/i);}
 const price=responseTemplates.find(x=>x.id==="precos").text;
 for(const amount of ["24,90","44,90","249,00","449,00"])assert.ok(price.includes(amount));
});
test("search is accent-insensitive and category-filtered",()=>{
 assert.ok(searchResponses(responseTemplates,"","redacao").some(x=>x.id==="redacao"));
 assert.deepEqual(searchResponses(responseTemplates,"Pagamentos e estornos","boleto").map(x=>x.id),["boleto"]);
 assert.equal(searchResponses(responseTemplates,"","zzzzz-no-match").length,0);
});
test("personal models validate structure and tolerate malformed storage; plain text remains uninterpreted",()=>{
 const input={title:"  Teste  ",text:" <script>alert(1)</script>\u0000 ",category:responseCategories[0]};
 assert.deepEqual(validateCustomResponse(input),{title:"Teste",text:"<script>alert(1)</script>",category:responseCategories[0]});
 assert.equal(validateCustomResponse({...input,category:"unknown"}),null);
 assert.deepEqual(loadCustomResponses("broken"),[]);
 const saved=loadCustomResponses(JSON.stringify([{...input,id:"custom-12345678"},{...input,id:"bad-id"},{...input,id:"custom-87654321",category:"other"}]));
 assert.equal(saved.length,1);assert.equal(saved[0].custom,true);assert.equal(saved[0].text,"<script>alert(1)</script>");
});
