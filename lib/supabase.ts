import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// null until you add the keys to .env.local. Only the public anon key is used here.
export const supabase = url && anon ? createClient(url, anon) : null;
