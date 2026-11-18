import axios from 'axios';
import { supabase } from '../lib/supabase';

/**
 * CivicAI API Client configuration.
 *
 * In local development, VITE_API_BASE_URL is typically empty, so calls default
 * to relative `/api/v1` proxied by Vite dev server.
 * When hosted on Render, VITE_API_BASE_URL can be the API service hostname or URL.
 */
const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
export const API_BASE_URL = configuredApiBaseUrl
  ? `${/^https?:\/\//i.test(configuredApiBaseUrl) ? '' : 'https://'}${configuredApiBaseUrl}`.replace(/\/+$/, '')
  : '';

export function getApiUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}

export function getMediaUrl(path?: string | null): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  return getApiUrl(path);
}

/** Pre-configured axios instance for CivicAI API */
const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach the current Supabase Auth access token to backend API requests.
api.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session?.access_token) {
      config.headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  }
  return config;
});

export default api;
