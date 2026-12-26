import api from "./api";
import { setSessionToken, clearSessionToken } from "./authSession";
import {clearPersonalSpace} from "./studentSpace";

export const registerStudent = async (data) => {
  const response = await api.post("/auth/register", data);
  return response.data;
};
export const loginStudent = async (data) => {
  const response = await api.post("/auth/login", data);
  if(response.data.token){clearPersonalSpace();setSessionToken(response.data.token);}
  return response.data;
};
export const selectStudentAccount=async grant=>{const response=await api.post("/auth/select-account",{grant});clearPersonalSpace();setSessionToken(response.data.token);return response.data;};
export const getMe = async () => {
  const response = await api.get("/auth/me");
  return response.data.student;
};
export const logoutStudent = async () => {
  try { await api.post("/auth/logout"); }
  finally { clearSessionToken();clearPersonalSpace(); }
};
export const updateMe = async fields => (await api.patch("/auth/me", fields)).data.student;
export const changePassword = async data => { await api.post("/auth/change-password", data); clearSessionToken(); };

export const requestInstitutionAccount = async code => (await api.post("/auth/institution-accounts",{code})).data;
export const completeSchoolProfile = async fields => (await api.patch("/auth/school-profile",fields)).data;
export const requestInstitutionSession = async code => (await api.post("/auth/institution-accounts/access",{code})).data;
export const getInstitutionAccounts = async () => (await api.get("/auth/institution-accounts")).data.items;

export const joinInstitution = async code => (await api.post("/auth/institution", { code })).data.student;

export const openAccountAccessTicket = async data => (await api.post("/auth/account-support",data)).data;

export const cancelInstitutionRequest = async id => (await api.delete("/auth/institution/"+encodeURIComponent(id))).data.student;
