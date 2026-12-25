import {test} from "node:test";
import assert from "node:assert/strict";
import {referralCode,referralFromSearch,referralPlansPath,referralUrl,withReferral} from "./referral.js";
test("referral link uses canonical public plans and coupon persists to both paid plans",()=>{
 assert.equal(referralUrl("juninho5"),"https://vestibule.com.br/planos?view=user&cupom=JUNINHO5");
 assert.equal(referralFromSearch("?cupom=juninho5"),"JUNINHO5");
 assert.equal(withReferral("/checkout/pro","juninho5"),"/checkout/pro?cupom=JUNINHO5");
 assert.equal(withReferral("/checkout/premium?billing=annual&method=card","juninho5"),"/checkout/premium?billing=annual&method=card&cupom=JUNINHO5");
 assert.equal(withReferral("/signup","juninho5"),"/signup");
});
test("malformed codes never become referral links or discounts",()=>{
 for(const code of ["","a&view=enterprise","<script>","https://bad.example","A".repeat(65)]){assert.equal(referralCode(code),"");assert.equal(referralUrl(code),"");}
 assert.equal(referralPlansPath("invalid!"),"/planos?view=user");
});
