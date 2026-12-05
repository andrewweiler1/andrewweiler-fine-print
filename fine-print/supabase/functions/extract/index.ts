// POST { text } from the signed-in app → { items } for the user to review. Nothing is saved here.
import { asCaller, cors, json } from "../_shared/supabase.ts";
import { extractItems, todayIn } from "../_shared/claude.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = await asCaller(req);
  if (!caller) return json({ error: "Sign in first." }, 401);

  const { text } = await req.json().catch(() => ({ text: "" }));
  if (typeof text !== "string" || !text.trim()) return json({ error: "Paste some text first." }, 400);

  const { data: profile } = await caller.db.from("profiles").select("timezone").eq("id", caller.userId).single();
  const tz = profile?.timezone ?? "America/New_York";
  try {
    const items = await extractItems(text, { today: todayIn(tz), timezone: tz });
    return json({ items });
  } catch (e) {
    console.error(e);
    return json({ error: "Couldn't read that right now. Try again." }, 502);
  }
});
