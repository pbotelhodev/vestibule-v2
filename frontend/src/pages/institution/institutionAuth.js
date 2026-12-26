import axios from "axios";
import api from "../../services/api";
import { getSessionExpiration,setSessionToken } from "../../services/authSession";
import {clearPersonalSpace} from "../../services/studentSpace";

const key = "vestibule.institution-session";
export const sessionExpiredEvent = "vestibule:institution-session-expired";
export function clearInstitutionSession() { sessionStorage.removeItem(key); }
export function getInstitutionToken() {
  const token = sessionStorage.getItem(key);
  const expires = getSessionExpiration(token);
  if (!expires || expires <= Date.now()) { clearInstitutionSession(); return null; }
  return token;
}
function saveToken(token) {
  if (!getSessionExpiration(token) || getSessionExpiration(token) <= Date.now()) throw new Error("Sessão institucional inválida.");
  sessionStorage.setItem(key, token);
}
export const institutionApi = axios.create({ baseURL: api.defaults.baseURL });
institutionApi.interceptors.request.use(config => {
  const token = getInstitutionToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
institutionApi.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !["/institution-auth/login","/institution-auth/access","/institution-auth/google/redeem"].includes(error.config?.url)) {
    clearInstitutionSession();
    window.dispatchEvent(new Event(sessionExpiredEvent));
  }
  return Promise.reject(error);
});
export async function institutionLogin(credentials) {
  const { data } = await institutionApi.post("/institution-auth/login", credentials);
  saveToken(data.token);
  return data;
}
export async function institutionAccess(credentials) {
  const {data}=await institutionApi.post("/institution-auth/access",credentials);
  if(data.kind==="staff")saveToken(data.token);
  else if(data.kind==="student"){clearPersonalSpace();setSessionToken(data.token);}
  else if(!Array.isArray(data.choices))throw new Error("Resposta de acesso inválida.");
  return data;
}
export async function redeemInstitutionGoogle(grant) {
  const {data}=await institutionApi.post("/institution-auth/google/redeem",{grant});
  saveToken(data.token);
  return data;
}
export async function getInstitutionMe() { return (await institutionApi.get("/institution-auth/me")).data; }
export async function institutionLogout() {
  try { await institutionApi.post("/institution-auth/logout"); }
  finally { clearInstitutionSession(); }
}
export async function institutionPasswordChange(fields) {
  await institutionApi.post("/institution-auth/change-password", fields);
  clearInstitutionSession();
}
export const institutionError = error => error?.response?.data?.message || error?.response?.data?.error || error?.message || "Não foi possível concluir esta operação.";