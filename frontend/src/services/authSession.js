const KEY = "vestibule.session";

// Client-side expiry is only a UX check. All authenticity and revocation checks happen server-side.
export const getSessionExpiration = token => {
  try {
    const parts = token?.split(".");
    if (parts?.length !== 3) return null;
    const raw = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(raw.padEnd(Math.ceil(raw.length / 4) * 4, "=")));
    return Number.isFinite(claims.exp) ? claims.exp * 1000 : null;
  } catch { return null; }
};
export const clearSessionToken = () => sessionStorage.removeItem(KEY);
export const getSessionToken = () => {
  const token = sessionStorage.getItem(KEY);
  const expiration = getSessionExpiration(token);
  if (!expiration || expiration <= Date.now()) { clearSessionToken(); return null; }
  return token;
};
export const setSessionToken = token => {
  if (!getSessionExpiration(token) || getSessionExpiration(token) <= Date.now()) throw new Error("Sessão inválida.");
  sessionStorage.setItem(KEY, token);
};

// A delayed response may belong to a previous login. Only reject the session
// actually used by the request; credential and OAuth proof errors are not
// evidence that a valid application session has been revoked.
export function shouldExpireSession({status,url,authorization,currentToken}) {
  if(status!==401||!currentToken||typeof authorization!=="string")return false;
  const path=String(url??"").split("?")[0];
  if(["/auth/login","/auth/register","/auth/account-support","/auth/select-account"].includes(path)||path.startsWith("/auth/google/"))return false;
  return authorization === `Bearer ${currentToken}`;
}