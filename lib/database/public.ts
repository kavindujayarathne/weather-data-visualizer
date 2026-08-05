import { createClient } from '@supabase/supabase-js';

// Anon client for public, read-only RPC calls (limited by RLS to aggregated data).
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
