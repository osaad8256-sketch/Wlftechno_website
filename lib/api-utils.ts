import { createClient } from "@supabase/supabase-js";

export function createSupabaseFromAuthHeader(authHeader: string | null) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  });
}

export function nextOrderNumber(lastOrderNumber: string | null) {
  const fallback = 10001;
  if (!lastOrderNumber) return `ORDER-${fallback}`;

  const numericPart = Number(lastOrderNumber.replace(/[^\d]/g, ""));
  if (!Number.isFinite(numericPart) || numericPart <= 0) return `ORDER-${fallback}`;
  return `ORDER-${numericPart + 1}`;
}
