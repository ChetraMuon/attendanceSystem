import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('attendance_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const isLogin = error.config?.url?.includes('/login');

    if (status === 401 && !isLogin) {
      localStorage.removeItem('attendance_token');
      localStorage.removeItem('attendance_user');
      window.dispatchEvent(new Event('attendance:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please check your connection.';
  if (!error.response) return 'Unable to reach the server. Check your connection and try again.';
  const data = error.response.data;
  if (data instanceof Blob) return 'The server could not complete this request.';
  return data?.message || error.message || fallback;
}

export function getValidationErrors(error) {
  const errors = error?.response?.data?.errors;
  if (!errors || typeof errors !== 'object') return {};
  return Object.fromEntries(
    Object.entries(errors).map(([key, messages]) => [key, Array.isArray(messages) ? messages[0] : messages])
  );
}

export async function downloadFile(path, filename) {
  const blob = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function stripApiPrefix(url = '') {
  return url.startsWith('/api/') ? url.slice(4) : url;
}

export default api;
