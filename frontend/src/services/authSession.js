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
