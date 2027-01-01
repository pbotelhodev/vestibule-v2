import {test} from "node:test";
import assert from "node:assert/strict";
import {safeSandboxBoletoUrl,boletoLine,validBoletoProjection,brasiliaDay} from "./institutionRenewalBoleto.js";
test("only exact HTTPS sandbox public boleto links permitted",()=>{
 assert.equal(safeSandboxBoletoUrl("https://sandbox.asaas.com/b/fixture"),"https://sandbox.asaas.com/b/fixture");
 for(const url of ["http://sandbox.asaas.com/b/fixture","https://www.asaas.com/b/foo","https://sandbox.asaas.com.evil.example/b/foo","https://x@sandbox.asaas.com/b/foo","https://sandbox.asaas.com:444/b/foo","https://api-sandbox.asaas.com/b/foo","https://sandbox.asaas.com/something"])assert.equal(safeSandboxBoletoUrl(url),null);
});
test("only 47 numeric digits, no prototype or unsafe availability coercion",()=>{
 assert.equal(boletoLine("1".repeat(47)),"1".repeat(47));
 for(const line of ["1".repeat(46),"1".repeat(48),"x".repeat(47),null])assert.equal(boletoLine(line),null);
 assert.equal(validBoletoProjection({available:false,boleto:null}),true);
 assert.equal(validBoletoProjection({available:"true",boleto:null}),false);
 assert.equal(validBoletoProjection({available:true,boleto:{status:"PENDING",amountCents:123}}),true);
 assert.equal(validBoletoProjection({available:true,boleto:{status:"unknown",amountCents:123}}),false);
});
test("Brasília date bounds use calendar dates",()=>{assert.match(brasiliaDay(),/^\d{4}-\d{2}-\d{2}$/);assert.equal((+new Date(brasiliaDay(365))-(+new Date(brasiliaDay())))/86400000,365);});
