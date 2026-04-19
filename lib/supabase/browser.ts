import { createBrowserClient as createSupabaseBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browserClient: ReturnType<typeof createSupabaseBrowserClient> | null = null;

const getSupabaseUrl = () => {
  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
  }

  return supabaseUrl;
};

const getSupabasePublishableKey = () => {
  if (!supabasePublishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
  }

  return supabasePublishableKey;
};

export const createBrowserClient = () => {
  if (browserClient) {
    return browserClient;
  }

  browserClient = createSupabaseBrowserClient(
    getSupabaseUrl(),
    getSupabasePublishableKey()
  );

  return browserClient;
};
