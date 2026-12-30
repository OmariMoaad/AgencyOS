import { createBrowserClient } from "@supabase/ssr";

/** Browser client, used only to sign in, sign out and set a first password. All data goes through /api. */
export const supabaseBrowser = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
