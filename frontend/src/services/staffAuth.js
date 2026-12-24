import axios from "axios";
import api from "./api";
import { getSessionExpiration } from "./authSession";

const KEY = "vestibule.staff-session";

export function clearStaffSessionToken() {
  sessionStorage.removeItem(KEY);
}
export function getStaffSessionToken() {
  const token = sessionStorage.getItem(KEY);
  const expiration = getSessionExpiration(token);
  if (!expiration || expiration <= Date.now()) { clearStaffSessionToken(); return null; }
  return token;
}
function setStaffSessionToken(token) {
  const expiration = getSessionExpiration(token);
  if (!expiration || expiration <= Date.now()) throw new Error("Sessão administrativa inválida.");
  sessionStorage.setItem(KEY,token);
}

// No shared authorization interceptors or storage with student sessions.
export const staffApi = axios.create({ baseURL: api.defaults.baseURL });
staffApi.interceptors.request.use(config => {
  const token = getStaffSessionToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
staffApi.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && error.config?.url !== "/staff-auth/login") {
    clearStaffSessionToken();
    window.dispatchEvent(new Event("vestibule:staff-session-expired"));
  }
  return Promise.reject(error);
});

export async function staffLogin(data) {
  const { data: response } = await staffApi.post("/staff-auth/login", data);
  setStaffSessionToken(response.token);
  return response;
}
export async function staffLogout() {
  try { await staffApi.post("/staff-auth/logout"); }
  finally { clearStaffSessionToken(); }
}
export async function getStaffMe() {
  return (await staffApi.get("/staff-auth/me")).data.staff;
}
export default staffApi;