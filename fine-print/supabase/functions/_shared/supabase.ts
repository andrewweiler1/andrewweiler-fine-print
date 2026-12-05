import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Full-access client for server-only work (webhooks, scheduled jobs). Never expose to the app. */
export const admin = (): SupabaseClient => createClient(URL, SERVICE, { auth: { persistSession: false } });

/** Client acting as the signed-in caller, so row-level security applies. */
export async function asCaller(req: Request): Promise<{ db: SupabaseClient; userId: string } | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return null;
  const db = createClient(URL, ANON, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data, error } = await db.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
  if (error || !data.user) return null;
  return { db, userId: data.user.id };
}

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
