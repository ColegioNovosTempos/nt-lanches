import { createClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

const SESSION_KEY = 'nt-admin-authorization';
type AdminSession = { token: string; expiresAt: string };

export function readAdminSession(): AdminSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (session && /^[a-f0-9]{64}$/.test(session.token) && Date.parse(session.expiresAt) > Date.now()) return session;
  } catch { /* Invalid local data never grants access. */ }
  sessionStorage.removeItem(SESSION_KEY);
  return null;
}

export function clearAdminSession() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem('admin-session');
  sessionStorage.removeItem('admin-last-activity');
}

// This client only supplies a bearer proof. Every privileged operation is checked by RLS.
export const adminSupabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        const session = readAdminSession();
        if (session) headers.set('x-admin-session', session.token);
        return fetch(input, { ...init, headers });
      },
    },
  },
);

export async function authorizeAdmin(pin: string): Promise<boolean> {
  clearAdminSession();
  const { data, error } = await supabase.rpc('admin_login', { pin });
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (typeof data.token !== 'string' || typeof data.expiresAt !== 'string') return false;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  return Boolean(readAdminSession());
}

export async function validateAdminSession(): Promise<boolean> {
  if (!readAdminSession()) return false;
  const { data, error } = await adminSupabase.rpc('has_admin_session');
  if (error || data !== true) { clearAdminSession(); return false; }
  return true;
}

export async function revokeAdminSession() {
  try { await adminSupabase.rpc('admin_logout'); } finally { clearAdminSession(); }
}

export async function requireAdminSession() {
  if (!await validateAdminSession()) throw new Error('Digite o PIN novamente para realizar esta ação.');
}