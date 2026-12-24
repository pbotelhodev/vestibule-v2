import test from "node:test";
import assert from "node:assert/strict";
import {tenantFromHostname,tenantUrl} from "./institutionHost.js";
test("domain uses only the assigned canonical institutional code",()=>{
 assert.equal(tenantFromHostname("colegiofoco.vestibule.com.br"),"colegiofoco");
 assert.equal(tenantFromHostname("colegiofoco.localhost",true),"colegiofoco");
 assert.equal(tenantFromHostname("colegiofoco.localhost",false),null);
 for(const h of ["www.vestibule.com.br","vestibule.com.br","api.vestibule.com.br","prefix.colegio.vestibule.com.br","colegio.vestibule.com.br.evil.test","a_b.vestibule.com.br"])assert.equal(tenantFromHostname(h),null);
 assert.equal(tenantUrl("elpidiofonseca"),"https://elpidiofonseca.vestibule.com.br");
 assert.equal(tenantUrl("api"),null);assert.equal(tenantUrl("a/b"),null);
});
