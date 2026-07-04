import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

function getSupabasePublishableKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}

export function hasSupabaseEnv() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && getSupabasePublishableKey());
}

export function createSupabaseUserClient(accessToken: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = getSupabasePublishableKey();

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase server environment variables are not configured.");
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    },
    auth: {
      persistSession: false
    }
  });
}

export function createSupabaseServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase service-role environment variables are not configured.");
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false
    }
  });
}

export function createSupabaseStateClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const stateKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? getSupabasePublishableKey();

  if (!supabaseUrl || !stateKey) {
    throw new Error("Supabase state-store environment variables are not configured.");
  }

  return createClient<Database>(supabaseUrl, stateKey, {
    auth: {
      persistSession: false
    }
  });
}
