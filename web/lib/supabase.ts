// Supabase clients - server only. The browser never gets a Supabase URL or key.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const URL = process.env.SUPABASE_URL ?? "";
const ANON = process.env.SUPABASE_ANON_KEY ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** Sign-in and team features are on only when all three server variables are set. */
export const authEnabled = () => !!(URL && ANON && SERVICE);

/** Session cookies: not readable by page scripts, sent only to this site. */
export const cookieDefaults = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
};

/** Client that acts as the signed-in user (reads go through Row Level Security). */
export async function userClient(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(URL, ANON, {
    cookieOptions: cookieDefaults,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, { ...options, ...cookieDefaults }));
        } catch {
          // called from a Server Component: the middleware refreshes the cookies instead
        }
      },
    },
  });
}

let service: SupabaseClient | null = null;

/** Service role client: only used by the server after its own role checks (writes, activity log). */
export function serviceClient(): SupabaseClient {
  service ??= createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
  return service;
}
