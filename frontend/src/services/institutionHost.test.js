import test from "node:test";
import assert from "node:assert/strict";
import {tenantFromHostname,tenantUrl,institutionPageUrl,mainSiteUrl,institutionShortName,publicAliasCanonicalUrl,institutionLoginCanonicalUrl} from "./institutionHost.js";
test("domain uses only the assigned canonical institutional code",()=>{
 assert.equal(tenantFromHostname("colegiofoco.vestibule.com.br"),"colegiofoco");
 assert.equal(tenantFromHostname("colegiofoco.localhost",true),"colegiofoco");
 assert.equal(tenantFromHostname("colegiofoco.localhost",false),null);
 for(const h of ["www.vestibule.com.br","vestibule.com.br","api.vestibule.com.br","prefix.colegio.vestibule.com.br","colegio.vestibule.com.br.evil.test","a_b.vestibule.com.br"])assert.equal(tenantFromHostname(h),null);
 assert.equal(tenantUrl("elpidiofonseca"),"https://elpidiofonseca.vestibule.com.br");
 assert.equal(tenantUrl("api"),null);assert.equal(tenantUrl("a/b"),null);
});

test("institution and personal portals use separate canonical origins",()=>{
 const local={hostname:"localhost",port:"5173"};const school={hostname:"colegiofoco.localhost",port:"5173"};
 assert.equal(institutionPageUrl("ColegioFoco","/instituicao/login",local,true),"http://colegiofoco.localhost:5173/login");
 assert.equal(institutionPageUrl("colegiofoco","/aluno",local,false),"https://colegiofoco.vestibule.com.br/aluno");
 assert.equal(mainSiteUrl("/student/dashboard?individual=1",school,true),"http://localhost:5173/student/dashboard?individual=1");
 assert.equal(mainSiteUrl("/student/dashboard?individual=1",school,false),"https://vestibule.com.br/student/dashboard?individual=1");
 assert.equal(institutionPageUrl("colegiofoco","/student/dashboard",local,true),null);
 assert.equal(institutionPageUrl("api","/aluno",local,true),null);
 assert.equal(institutionPageUrl("bad.example","/aluno",local,true),null);
});

test("institution brand uses last two names without altering the official name",()=>{assert.equal(institutionShortName("ESCOLA ESTADUAL ELPÍDIO FONSECA"),"ELPÍDIO FONSECA");assert.equal(institutionShortName("Doutor Bento Magalhães"),"Bento Magalhães");assert.equal(institutionShortName("Colégio Foco"),"Colégio Foco");});

test("www alias preserves referral query and hash without redirecting institutions",()=>{
 assert.equal(publicAliasCanonicalUrl("https://www.vestibule.com.br/planos?cupom=PEDRO5#preco"),"https://vestibule.com.br/planos?cupom=PEDRO5#preco");
 assert.equal(publicAliasCanonicalUrl("http://www.vestibule.com.br/"),"https://vestibule.com.br/");
 for(const url of ["https://vestibule.com.br/","https://colegiofoco.vestibule.com.br/login","https://www.vestibule.com.br.evil.test/","invalid"])assert.equal(publicAliasCanonicalUrl(url),null);
});
test("one school login URL preserves Google grant and explicit logout query",()=>{
 assert.equal(institutionLoginCanonicalUrl("https://colegiofoco.vestibule.com.br/"),"https://colegiofoco.vestibule.com.br/login");
 assert.equal(institutionLoginCanonicalUrl("http://colegiofoco.localhost:5173/?sessao=verificada#conta:grant",true),"http://colegiofoco.localhost:5173/login?sessao=verificada#conta:grant");
 assert.equal(institutionLoginCanonicalUrl("https://colegiofoco.vestibule.com.br/instituicao/login#equipe:grant"),"https://colegiofoco.vestibule.com.br/login#equipe:grant");
 assert.equal(institutionLoginCanonicalUrl("https://vestibule.com.br/"),null);
 assert.equal(institutionLoginCanonicalUrl("https://colegiofoco.vestibule.com.br/instituicao"),null);
 assert.equal(institutionLoginCanonicalUrl("https://colegiofoco.vestibule.com.br/login"),null);
});

test("temporary institutional access link uses canonical login without secrets or arbitrary ports",async()=>{
 const {institutionLoginDisclosureUrl}=await import("./institutionHost.js");
 assert.equal(institutionLoginDisclosureUrl("school-code",{hostname:"localhost",port:"5191"}),"http://school-code.localhost:5173/login");
 assert.equal(institutionLoginDisclosureUrl("school-code",{hostname:"vestibule.com.br"}),"https://school-code.vestibule.com.br/login");
 assert.equal(institutionLoginDisclosureUrl("bad.example",{hostname:"localhost"}),null);
});
