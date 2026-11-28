import { refreshSession } from "./http.js";
import { API_BASE_URL } from "../config/apiConfig.js";
import axios from "axios";

const api = axios.create({
  withCredentials: true,
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor para enviar o token JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(response => response, async error => {
  const config = error.config;
  if (error.response?.status === 401 && config && !config._retried && !config.url?.includes("/auth/")) {
    config._retried = true;
    const token = await refreshSession();config.headers.Authorization = `Bearer ${token}`;return api(config);
  }
  return Promise.reject(error);
});
export default api;
