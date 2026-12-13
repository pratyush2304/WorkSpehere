import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '';

export const TOKEN_STORAGE_KEY = 'worksphere_token';
export const USER_STORAGE_KEY = 'worksphere_user';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event('worksphere:unauthorized'));
    }
    return Promise.reject(error);
  }
);
