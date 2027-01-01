export const CONSENT_VERSION = "1";
export const CONSENT_COOKIE = "vestibule_consent";
export const CONSENT_MAX_AGE = 180 * 24 * 60 * 60;
export const COOKIE_PREFERENCES_EVENT = "vestibule:cookie-preferences";
export const CONSENT_CHANGED_EVENT = "vestibule:consent-changed";
const OPTIONAL_PREFIX = "vestibule:coupon-celebrated:";
const locallyDenied = new WeakSet();

// Host-only cookie: one versioned, anonymous preference, never an identity token.
export function parseConsent(cookieString) {
  const value = String(cookieString || "").split(";").map(part => part.trim())
    .find(part => part.startsWith(CONSENT_COOKIE + "="))?.slice(CONSENT_COOKIE.length + 1);
  if (value === CONSENT_VERSION + ".essential") return "essential";
  if (value === CONSENT_VERSION + ".functional") return "functional";
  return null;
}

export function readConsent(doc = globalThis.document) {
  try { return locallyDenied.has(doc) ? null : parseConsent(doc?.cookie); } catch { return null; }
}

export function consentCookieString(choice, secure = true) {
  if (!["essential", "functional"].includes(choice)) throw new TypeError("Invalid cookie preference");
  return CONSENT_COOKIE + "=" + CONSENT_VERSION + "." + choice +
    "; Path=/; Max-Age=" + CONSENT_MAX_AGE + "; SameSite=Lax" + (secure ? "; Secure" : "");
}

export function clearOptionalStorage(storage) {
  try {
    storage ??= globalThis.sessionStorage;
    for (let index = storage.length - 1; index >= 0; index--) {
      const key = storage.key(index);
      if (key?.startsWith(OPTIONAL_PREFIX)) storage.removeItem(key);
    }
  } catch { /* Storage may be disabled. */ }
}

export function optionalStorageAllowed(doc = globalThis.document) {
  return readConsent(doc) === "functional";
}

export function writeConsent(choice, doc = globalThis.document, location = globalThis.location, storage) {
  try { doc.cookie = consentCookieString(choice, location?.protocol === "https:"); }
  catch { /* No persistent consent when cookies are unavailable. */ }
  let saved = null;
  try { saved = parseConsent(doc?.cookie); } catch { /* Treat unreadable consent as denied. */ }
  if (saved === choice) locallyDenied.delete(doc);
  else if (doc && typeof doc === "object") locallyDenied.add(doc);
  if (choice === "essential" || saved !== "functional") clearOptionalStorage(storage);
  return saved === choice ? saved : null;
}

// Only this decorative checkout preference is optional. The coupon and payment
// session are deliberately not controlled by this consent.
export function rememberCouponCelebration(mark, storage, doc = globalThis.document) {
  if (!String(mark).startsWith(OPTIONAL_PREFIX) || !optionalStorageAllowed(doc)) return false;
  try {
    storage ??= globalThis.sessionStorage;
    const already = storage.getItem(mark) === "1";
    if (!already) storage.setItem(mark, "1");
    return already;
  } catch { return false; }
}
export function removeCouponCelebration(mark, storage) {
  if (!String(mark).startsWith(OPTIONAL_PREFIX)) return;
  try { (storage ?? globalThis.sessionStorage).removeItem(mark); } catch { /* Storage may be disabled. */ }
}

export function openCookiePreferences() {
  globalThis.window?.dispatchEvent(new Event(COOKIE_PREFERENCES_EVENT));
}
