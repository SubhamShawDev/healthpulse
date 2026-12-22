import axios from 'axios';

// One shared axios instance for the whole app.
// "/api" is forwarded to the Express server by the Vite proxy (see vite.config.js).
const api = axios.create({
  baseURL: '/api',
});

// Before every request: attach the login token if we have one
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// After every response: if the token is no longer valid, log the user out
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthCall && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.location.href = '/login?expired=1';
    }
    return Promise.reject(error);
  }
);

// Turns any axios error into a message we can show to the user
export function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.request && !error.response) {
    return 'Cannot reach the Healthpulse server. Please check that it is running and try again.';
  }
  return 'Something went wrong. Please try again.';
}

// Returns the field errors object sent by the server, e.g. { email: 'Email is required.' }
export function getFieldErrors(error) {
  return error.response?.data?.errors || {};
}

export default api;
