import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../utils/network';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('Cloud sync is not configured. Check your Supabase environment keys.');
  }
  return supabase;
}

let pendingSignInPromise: Promise<string> | null = null;

/**
 * Silent Anonymous Auth helper:
 * Reuses existing session if present; otherwise signs in anonymously.
 * Only called for Online Group Rooms or Saved Spots — never required for Solo or Pass-the-Phone.
 */
export async function ensureSignedIn(): Promise<string> {
  const client = requireSupabaseClient();

  const { data: sessionData, error: sessionError } = await withTimeout(client.auth.getSession());
  if (!sessionError && sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }

  if (pendingSignInPromise) {
    return pendingSignInPromise;
  }

  pendingSignInPromise = (async () => {
    try {
      const { data, error } = await withTimeout(client.auth.signInAnonymously());
      if (error) {
        throw error;
      }
      if (!data.user?.id) {
        throw new Error('Could not initialize anonymous user session.');
      }
      return data.user.id;
    } finally {
      pendingSignInPromise = null;
    }
  })();

  return pendingSignInPromise;
}
