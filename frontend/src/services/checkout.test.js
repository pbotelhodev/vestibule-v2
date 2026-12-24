import test from "node:test";
import assert from "node:assert/strict";
import { checkoutPath, postAuthDestination, shouldPreserveCheckout } from "./checkout.js";

test("paid plans have distinct valid checkout routes", () => {
  assert.equal(checkoutPath("pro"), "/checkout/pro");
  assert.equal(checkoutPath("premium"), "/checkout/premium");
  assert.equal(checkoutPath("free"), null);
  assert.equal(postAuthDestination(checkoutPath("pro")), "/checkout/pro");
  assert.equal(postAuthDestination(checkoutPath("premium")), "/checkout/premium");
  assert.equal(shouldPreserveCheckout("/checkout/premium"), true);
});
test("post-auth rejects unsafe or unsupported return destinations", () => {
  for(const invalid of [null, "https://untrusted.test", "//untrusted.test", "/checkout/free", "/checkout/pro/extra", "/student\\@untrusted.test", "javascript:alert(1)"]){
    assert.equal(postAuthDestination(invalid), "/student/dashboard");
  }
  assert.equal(postAuthDestination("/student/simulados"), "/student/simulados");
  assert.equal(shouldPreserveCheckout("/student/perfil"), false);
});
