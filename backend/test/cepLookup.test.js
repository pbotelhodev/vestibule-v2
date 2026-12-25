const test=require("node:test");
const assert=require("node:assert/strict");
const {lookupCep,cleanCep}=require("../src/services/CepLookupService");
const ok=(data)=>({ok:true,json:async()=>data});

test("CEP aceita somente 8 dígitos ou máscara brasileira",async()=>{
 assert.equal(cleanCep("01001-000"),"01001000");
 for(const value of ["1","01001a000","010010000","https://foo.test",null])await assert.rejects(lookupCep(value,()=>{throw Error("must not fetch")}),{status:400});
});
test("localiza endereço, normaliza UF, ignora dados não necessários e usa cache",async()=>{
 let calls=0;
 const fetcher=async(url,opts)=>{calls++;assert.equal(url,"https://viacep.com.br/ws/01001000/json/");assert.equal(opts.redirect,"error");return ok({cep:"01001-000",logradouro:"Praça da Sé",bairro:"Sé",localidade:"São Paulo",uf:"sp",ibge:"3550308",complemento:"não usar"});};
 const expected={zipCode:"01001000",street:"Praça da Sé",neighborhood:"Sé",city:"São Paulo",state:"SP"};
 assert.deepEqual(await lookupCep("01001-000",fetcher),expected);
 assert.deepEqual(await lookupCep("01001000",fetcher),expected);
 assert.equal(calls,1);
});
test("CEP genérico permite completar rua e bairro manualmente",async()=>{
 assert.deepEqual(await lookupCep("39400000",async()=>ok({cep:"39400-000",localidade:"Montes Claros",uf:"MG",logradouro:"",bairro:""})),{zipCode:"39400000",street:"",neighborhood:"",city:"Montes Claros",state:"MG"});
});
test("CEP inexistente, falha de rede e resposta malformada não alteram dados",async()=>{
 await assert.rejects(lookupCep("99999999",async()=>ok({erro:true})),{status:404});
 await assert.rejects(lookupCep("99999998",async()=>{throw Error("network")}),{status:503});
 await assert.rejects(lookupCep("99999997",async()=>ok({cep:"99999-96",localidade:"Cidade",uf:"MG"})),{status:502});
});
test("consultas simultâneas do mesmo CEP são consolidadas",async()=>{
 let calls=0;
 const fetcher=async()=>{calls++;await new Promise(r=>setTimeout(r,10));return ok({cep:"30130-010",localidade:"Belo Horizonte",uf:"MG",logradouro:"Rua",bairro:"Centro"});};
 const [a,b]=await Promise.all([lookupCep("30130010",fetcher),lookupCep("30130-010",fetcher)]);
 assert.deepEqual(a,b);assert.equal(calls,1);
});
