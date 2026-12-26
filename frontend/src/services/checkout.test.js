import test from "node:test";
import assert from "node:assert/strict";
import { checkoutPath, checkoutPresentation, subscriptionMode, resumeCheckoutOrder, checkoutAuthPath, checkoutReturnFrom, postAuthDestination, shouldPreserveCheckout, checkoutAccountGaps, isCheckoutPhoneValid, sandboxPaymentAllowed } from "./checkout.js";

test("checkout requires explicit sandbox authorization and method availability", () => {
  const cfg={environment:"sandbox",enabled:true,pix:true,card:true,pixAutomatic:false};
  assert.equal(sandboxPaymentAllowed(cfg,"pix"),true);
  assert.equal(sandboxPaymentAllowed(cfg,"card"),true);
  assert.equal(sandboxPaymentAllowed(cfg,"pix_automatic"),false);
  assert.equal(sandboxPaymentAllowed({...cfg,pixAutomatic:true},"pix_automatic"),true);
  for(const config of [null,{}, {...cfg,enabled:false},{...cfg,environment:"production"}])assert.equal(sandboxPaymentAllowed(config,"card"),false);
  assert.equal(sandboxPaymentAllowed(cfg,"unknown"),false);
});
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

test("only missing account data needs completion", () => {
  const existing = {name:"Aluno Teste",email:"aluno@example.test",phone:"(38) 99999-9999"};
  assert.deepEqual(checkoutAccountGaps(existing), []);
  assert.deepEqual(checkoutAccountGaps({ ...existing, phone:null }), ["phone"]);
  assert.deepEqual(checkoutAccountGaps({ ...existing, name:"", phone:"123" }), ["name","phone"]);
  assert.deepEqual(checkoutAccountGaps({ ...existing, email:"invalid" }), ["email"]);
  assert.equal(isCheckoutPhoneValid("+55 (38) 99999-9999"), true);
});
test("checkout preserves selected annual billing and payment method through login and signup", () => {
  const destination = checkoutPath("premium", "annual", "card");
  assert.equal(destination, "/checkout/premium?billing=annual&method=card");
  const login = checkoutAuthPath("login", destination);
  const signup = checkoutAuthPath("signup", checkoutReturnFrom({ search: login.split("?")[1] }));
  assert.equal(checkoutReturnFrom({ search: signup.split("?")[1] }), destination);
  assert.equal(postAuthDestination(destination), destination);
  assert.equal(checkoutReturnFrom({state:{from:"/checkout/pro"}}), "/checkout/pro");
  assert.equal(checkoutReturnFrom({search:"?returnTo=https://bad.test"}), undefined);
  assert.equal(checkoutReturnFrom({search:"?returnTo="+encodeURIComponent("/checkout/pro?billing=annual&method=card&redirect=https://bad.test")}), undefined);
  assert.equal(checkoutAuthPath("login","//bad.test"), "/login");
});
test("checkout distinguishes renewal, upgrade, downgrade and a new subscription", () => {
  assert.equal(subscriptionMode("PRO","pro"), "renew");
  assert.equal(subscriptionMode("premium","premium"), "renew");
  assert.equal(subscriptionMode("pro","premium"), "upgrade");
  assert.equal(subscriptionMode("premium","pro"), "downgrade");
  assert.equal(subscriptionMode("free","premium"), "new");
  assert.equal(subscriptionMode(undefined,"pro"), "new");
});
test("direct visitors and discovery links receive welcoming checkout copy, explicit signups keep checkout copy",()=>{
  assert.equal(checkoutPresentation("", "Premium").title, "Conheça o Vestibule Premium");
  assert.equal(checkoutPresentation("?billing=annual&method=card&cupom=TESTE", "Pro").title, "Conheça o Vestibule Pro");
  assert.equal(checkoutPresentation("?intent=subscribe&billing=annual&method=card&cupom=TESTE", "Premium").title, "Finalize sua assinatura");
  const target=checkoutPath("premium",undefined,undefined,"subscribe");
  assert.equal(target,"/checkout/premium?intent=subscribe");
  const withCoupon=target+"&cupom=TESTE";
  assert.equal(checkoutReturnFrom({search:checkoutAuthPath("login",withCoupon).split("?")[1]}),withCoupon);
  assert.equal(shouldPreserveCheckout(target+"&redirect=https%3A%2F%2Fbad.test"),false);
  assert.equal(shouldPreserveCheckout(target+"&intent=subscribe"),false);
});

test("Asaas callback returns to the same order through sign-in but validates its format",()=>{
  const path="/checkout/premium?billing=annual&method=card&order=0123456789abcdef0123456789abcdef";
  assert.equal(postAuthDestination(path),path);
  assert.equal(shouldPreserveCheckout(path+"&order=0123456789abcdef0123456789abcdef"),false);
  assert.equal(shouldPreserveCheckout("/checkout/pro?order=evil"),false);
});


test("fresh checkout ignores old receipts, resumes unresolved orders and preserves explicit callback separately",()=>{
 const receipt={id:"paid-1",status:"CONFIRMED",plan:"pro",billing:"annual",paymentMethod:"card"};
 const secondReceipt={...receipt,id:"paid-2",status:"RECEIVED"};
 assert.equal(resumeCheckoutOrder([receipt,secondReceipt],"Pro","annual","card"),null);
 const open={...receipt,id:"open-1",status:"OPEN"};
 const review={...receipt,id:"review-1",status:"REVIEW",plan:"premium"};
 assert.deepEqual(resumeCheckoutOrder([receipt,review,open],"Pro","annual","card"),open);
 assert.deepEqual(resumeCheckoutOrder([receipt,review],"Pro","annual","card"),review);
 assert.equal(resumeCheckoutOrder([receipt,{...open,status:"FAILED"},{...review,status:"REFUNDED"}],"Pro","annual","card"),null);
 assert.equal(shouldPreserveCheckout("/checkout/pro?order=0123456789abcdef0123456789abcdef"),true);
});

test("attempt checkout resumes only credits and subscriptions never reuse credit orders",()=>{
 const credit={id:"credit",product:"attempt",plan:"free",billing:"one_time",paymentMethod:"pix",status:"OPEN"};
 const subscription={id:"subscription",product:"subscription",plan:"pro",billing:"annual",paymentMethod:"card",status:"OPEN"};
 assert.equal(resumeCheckoutOrder([credit,subscription],"pro","annual","card"),subscription);
 assert.equal(resumeCheckoutOrder([credit],"pro","annual","card"),null);
 assert.equal(resumeCheckoutOrder([subscription,credit],"free","one_time","card","attempt"),credit);
 assert.equal(resumeCheckoutOrder([subscription,{...credit,status:"CONFIRMED"}],"free","one_time","pix","attempt"),null);
});