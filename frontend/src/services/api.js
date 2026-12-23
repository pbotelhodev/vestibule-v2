import axios from "axios"
import { getSessionToken, clearSessionToken } from "./authSession";

/* Instância central */
const api = axios.create({
    baseURL: import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
      ? "http://localhost:3333/api"
      : import.meta.env.VITE_API_URL
})

api.interceptors.request.use(config => {
  const token = getSessionToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && getSessionToken() && !error.config?.url?.startsWith("/auth/login")) {
    clearSessionToken();
    window.dispatchEvent(new Event("vestibule:session-expired"));
  }
  return Promise.reject(error);
});

export default api