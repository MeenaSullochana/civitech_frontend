import axios from 'axios';

export const TOKEN_KEY = 'lm_token';

const PRIMARY = import.meta.env.VITE_API_URL || '/api';
const FALLBACK = import.meta.env.VITE_API_FALLBACK || 'https://civitech-backend.onrender.com/api';

const api = axios.create({ baseURL: PRIMARY });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const cfg = err.config;
    const url = cfg?.url || '';
    const networkFail = !err.response && (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED');
    if (networkFail && cfg && !cfg.__retried && FALLBACK && cfg.baseURL !== FALLBACK) {
      cfg.__retried = true;
      cfg.baseURL = FALLBACK;
      return api.request(cfg);
    }
    if (err.response?.status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      if (!location.pathname.startsWith('/login')) location.assign('/login');
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message ||
  (err?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : err?.message) ||
  fallback;

export default api;
