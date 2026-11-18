import type { User } from '../stores/authStore';
import api from './api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

function requireSupabase() {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase Auth is not configured. Set the VITE_SUPABASE_* environment variables.');
  }
  return supabase;
}

const profileRequests = new Map<string, Promise<User>>();

export function fetchApplicationProfile(accessToken: string): Promise<User> {
  const existingRequest = profileRequests.get(accessToken);
  if (existingRequest) return existingRequest;

  const request = api
    .get<User>('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    .then(({ data }) => data)
    .finally(() => profileRequests.delete(accessToken));
  profileRequests.set(accessToken, request);
  return request;
}

export async function signInWithPassword(email: string, password: string): Promise<User> {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.session) throw new Error('No active session was returned. Confirm your email and try again.');
  return fetchApplicationProfile(data.session.access_token);
}

export async function signUpWithPassword(
  email: string,
  password: string,
  fullName: string,
  phone?: string,
): Promise<User | null> {
  const client = requireSupabase();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, phone },
    },
  });
  if (error) throw error;
  if (!data.session) return null;
  return fetchApplicationProfile(data.session.access_token);
}

export async function signInWithGoogle(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
