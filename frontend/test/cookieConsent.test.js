import test from "node:test";
import assert from "node:assert/strict";
import { CONSENT_COOKIE, CONSENT_VERSION, CONSENT_MAX_AGE, parseConsent, readConsent,
  consentCookieString, writeConsent, optionalStorageAllowed, clearOptionalStorage,
  rememberCouponCelebration, removeCouponCelebration } from "../src/services/cookieConsent.js";

const essentialKeys = ["vestibule:pending-coupon", "vestibule:student-session", "vestibule:oauth"];
const optionalKey = "vestibule:coupon-celebrated:123:ABC";
function mockBrowser(version = null, blocked = false) {
  const jar = new Map([["something_else", "untouched"]]);
  if (version) jar.set(CONSENT_COOKIE, version);
  let lastCookie;
  const storage = new Map(essentialKeys.map(key => [key, "test"]));
  const session = {get length(){return storage.size;},key(i){return [...storage.keys()][i]??null;},
    getItem(key){return storage.get(key)??null;},setItem(key,value){storage.set(key,value);},removeItem(key){storage.delete(key);}};
  const doc = {
    get cookie(){return [...jar].map(([name,value])=>name+"="+value).join("; ");},
    set cookie(value){lastCookie=value;if(!blocked) {const [name,...parts]=value.split(";")[0].split("=");jar.set(name,parts.join("="));}}
  };
  return {doc, session, storage, jar, get lastCookie(){return lastCookie;}};
}

test("defaults to essential behavior, refuses stale or malformed consent",()=>{
  for (const raw of [null, "0.functional", "1.invalid", "1", "true", "1.functional.other"]) {
    const env=mockBrowser(raw);
    assert.equal(readConsent(env.doc), null);
    assert.equal(optionalStorageAllowed(env.doc), false);
    assert.equal(rememberCouponCelebration(optionalKey, env.session, env.doc), false);
    assert.equal(env.storage.has(optionalKey), false);
  }
  assert.equal(parseConsent("bad_vestibule_consent=1.functional"),null);
});
test("reject persists across new reads, essential sessions stay intact",()=>{
  const e=mockBrowser();
  e.storage.set(optionalKey,"1");
  assert.equal(writeConsent("essential",e.doc,{protocol:"https:"},e.session),"essential");
  assert.equal(readConsent(e.doc),"essential");
  assert.equal(e.storage.has(optionalKey),false);
  essentialKeys.forEach(key=>assert.equal(e.storage.get(key),"test"));
  assert.equal(e.jar.get("something_else"),"untouched");
  assert.match(e.lastCookie,/SameSite=Lax; Secure$/);
  assert.ok(e.lastCookie.includes("Max-Age="+CONSENT_MAX_AGE));
  assert.ok(!e.lastCookie.match(/Domain=/i));
});
test("explicit functional permission permits only the identified optional decoration; revoke clears it",()=>{
  const e=mockBrowser();
  assert.equal(writeConsent("functional",e.doc,{protocol:"https:"},e.session),"functional");
  assert.equal(rememberCouponCelebration(optionalKey,e.session,e.doc),false);
  assert.equal(rememberCouponCelebration(optionalKey,e.session,e.doc),true);
  assert.equal(rememberCouponCelebration(essentialKeys[0],e.session,e.doc),false);
  clearOptionalStorage(e.session);
  assert.equal(e.storage.has(optionalKey),false);
  rememberCouponCelebration(optionalKey,e.session,e.doc);
  removeCouponCelebration(optionalKey,e.session);
  assert.equal(e.storage.has(optionalKey),false);
  rememberCouponCelebration(optionalKey,e.session,e.doc);
  writeConsent("essential",e.doc,{protocol:"https:"},e.session);
  assert.equal(optionalStorageAllowed(e.doc),false);
  assert.equal(e.storage.has(optionalKey),false);
  assert.equal(rememberCouponCelebration(optionalKey,e.session,e.doc),false);
  essentialKeys.forEach(k=>assert.equal(e.session.getItem(k),"test"));
});
test("storage disabled fails closed and never invents consent",()=>{
  const e=mockBrowser(null,true);
  assert.equal(writeConsent("functional",e.doc,{protocol:"https:"},e.session),null);
  assert.equal(rememberCouponCelebration(optionalKey,e.session,e.doc),false);
  const stale=mockBrowser("1.functional",true);
  stale.session.setItem(optionalKey,"1");
  assert.equal(writeConsent("essential",stale.doc,{protocol:"https:"},stale.session),null);
  assert.equal(optionalStorageAllowed(stale.doc),false);
  assert.equal(stale.session.getItem(optionalKey),null);
  assert.throws(()=>consentCookieString("anything"),TypeError);
  assert.equal(consentCookieString("essential",false),CONSENT_COOKIE+"="+CONSENT_VERSION+".essential; Path=/; Max-Age="+CONSENT_MAX_AGE+"; SameSite=Lax");
});
