import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

export function getSupabaseServiceKeyRole(): 'missing' | 'service_role' | 'anon_or_publishable' | 'unknown' {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'anon_or_publishable';
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('eyJ')) {
    const parts = key.split('.');
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
          role?: string;
        };
        if (payload.role === 'service_role') return 'service_role';
        if (payload.role) return 'anon_or_publishable';
      } catch {
        return 'unknown';
      }
    }
  }
  return 'unknown';
}

export function isSupabaseAdminConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const keyRole = getSupabaseServiceKeyRole();
  return Boolean(url && keyRole !== 'missing' && keyRole !== 'anon_or_publishable');
}

export function getSupabaseAdmin(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY_VIOLATION: getSupabaseAdmin must only execute on the server.');
  }
  if (cachedClient) return cachedClient;

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !serviceRoleKey) {
    throw new SupabaseConfigError(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY server environment variable.'
    );
  }

  if (getSupabaseServiceKeyRole() === 'anon_or_publishable') {
    throw new SupabaseConfigError(
      'SUPABASE_SERVICE_ROLE_KEY is set to a public/anon key. Replace it with your Supabase service_role (or sb_secret_) key.'
    );
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}
