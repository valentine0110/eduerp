import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const isSupabaseConfigured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl) &&
  supabaseAnonKey !== 'placeholder-key' &&
  supabaseAnonKey.length > 20;

/**
 * Demo accounts are deliberately limited to the local Vite development server.
 * A production build without Supabase must fail closed instead of exposing a
 * known administrator login to the internet.
 */
export const isLocalDemoMode = import.meta.env.DEV && !isSupabaseConfigured;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});
