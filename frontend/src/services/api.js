import axios from "axios"
import { getSessionToken, clearSessionToken, shouldExpireSession } from "./authSession";

/* Instância central: produção nunca recorre ao localhost nem a uma URL HTTP. */
const configuredApi = import.meta.env.VITE_API_URL;
const publicApi = "https://vestibule-api.smarttex.com.br/api";
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) || window.location.hostname.endsWith(".localhost");
const baseURL = import.meta.env.DEV
  ? (loopback ? "http://localhost:3333/api" : configuredApi || "http://localhost:3333/api")
  : (configuredApi?.startsWith("https://") ? configuredApi : publicApi);
const api = axios.create({ baseURL });
api.interceptors.request.use(config => {
  const token = getSessionToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response => response, error => {
  const headers = error.config?.headers;
  const authorization = headers?.get?.("Authorization") ?? headers?.Authorization ?? headers?.authorization;
  if (shouldExpireSession({ status: error.response?.status, url: error.config?.url, authorization, currentToken: getSessionToken() })) {
    clearSessionToken();
    window.dispatchEvent(new Event("vestibule:session-expired"));
  }
  return Promise.reject(error);
});

export default api