/**
 * Supabase integration contract & configuration helper.
 * Mirrors the schema in /supabase/migrations/001_initial_schema.sql.
 * In this AI Studio preview, server.ts serves the identical contracts via SQLite;
 * when deploying to Vercel + Supabase, point NEXT_PUBLIC_SUPABASE_URL and keys to your project.
 */
export interface SupabaseEnvConfig {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || null;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null;
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
  };
}

export const PRIVATE_VERIFICATION_BUCKET = 'guide-verification-private';
