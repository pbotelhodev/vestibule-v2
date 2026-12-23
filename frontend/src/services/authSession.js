const KEY = "vestibule.session";
export const getSessionToken = () => sessionStorage.getItem(KEY);
export const setSessionToken = token => sessionStorage.setItem(KEY, token);
export const clearSessionToken = () => sessionStorage.removeItem(KEY);
