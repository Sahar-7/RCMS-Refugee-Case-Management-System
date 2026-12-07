import axios from 'axios';

// The deployed API URL comes from .env (VUE_APP_API_URL). Falls back to a local server.
export const API_URL = (process.env.VUE_APP_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

const http = axios.create({ baseURL: API_URL, timeout: 25000 });

// Attach the session token to every request
http.interceptors.request.use((config) => {
  const token = localStorage.getItem('rcms_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turn API errors into readable messages; send the user to sign-in when the session ends
http.interceptors.response.use(
  (res) => res,
  async (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/mfa')) {
      localStorage.removeItem('rcms_token');
      localStorage.removeItem('rcms_user');
      if (!window.location.hash.includes('/login')) window.location.hash = '#/login?expired=1';
    }
    let data = err.response?.data;
    if (data instanceof Blob) { try { data = JSON.parse(await data.text()); } catch (e) { data = null; } }
    let message = data?.error || (err.code === 'ECONNABORTED' ? 'The server took too long to respond. Please try again.' : null)
      || (!err.response ? 'Cannot reach the server. Check your internet connection.' : 'Something went wrong. Please try again.');
    if (data?.details?.length) message += `: ${data.details.join(', ')}`;
    const e = new Error(message);
    e.status = err.response?.status;
    return Promise.reject(e);
  },
);

// Download a protected file (CSV, PDF, documents) with the auth header
export async function download(path, params, fallbackName) {
  const res = await http.get(path, { params, responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const name = (cd.match(/filename="?([^"]+)"?/) || [])[1] || fallbackName || 'download';
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default http;
