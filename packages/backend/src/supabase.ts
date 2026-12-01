import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Thrown when required backend environment variables are missing.
 */
export class BackendConfigError extends Error {
  readonly statusCode = 500;

  constructor(message: string) {
    super(message);
    this.name = "BackendConfigError";
  }
}

/**
 * Create a stateless server-side Supabase client.
 *
 * Prefers server-only credentials (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`),
 * falling back to public Supabase env vars used elsewhere in the monorepo until
 * service-role credentials are configured.
 */
export function createBackendSupabaseClient(): SupabaseClient {
  const url =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url) {
    throw new BackendConfigError(
      "Missing SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL environment variable.",
    );
  }

  if (!key) {
    throw new BackendConfigError(
      "Missing SUPABASE_SERVICE_ROLE_KEY (or fallback Supabase key) environment variable.",
    );
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
