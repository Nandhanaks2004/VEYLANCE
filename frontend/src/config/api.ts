import axios from 'axios';

/**
 * Normalize base API URL:
 * - Strips trailing slashes
 * - Strips accidental trailing '/api' to prevent duplicate '/api/api' paths
 * - In production, never falls back blindly to localhost:8002
 */
const getBaseApiUrl = (): string => {
  const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '').replace(/\/api\/?$/, '');
  }
  // Fallback for local development
  if (import.meta.env.DEV) {
    return 'http://localhost:8002';
  }
  // In production, fallback to the verified Railway production backend
  return 'https://veylance-production.up.railway.app';
};

const getWsBaseUrl = (apiUrl: string): string => {
  const envWs = (import.meta.env.VITE_WS_BASE_URL || '').trim();
  if (envWs) {
    return envWs.replace(/\/+$/, '');
  }
  if (apiUrl.startsWith('https://')) {
    return apiUrl.replace(/^https:\/\//, 'wss://');
  }
  if (apiUrl.startsWith('http://')) {
    return apiUrl.replace(/^http:\/\//, 'ws://');
  }
  if (typeof window !== 'undefined' && window.location.host) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }
  return 'ws://localhost:8002';
};

export const API_BASE_URL = getBaseApiUrl();
export const WS_BASE_URL = getWsBaseUrl(API_BASE_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default apiClient;
