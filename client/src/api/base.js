// Backend origin. Leave VITE_API_BASE_URL unset for local development so Vite
// proxies /api to http://localhost:5000. In production it points at the API
// host, for example https://rodic-api.onrender.com.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE_URL}/api${path}`;
}
