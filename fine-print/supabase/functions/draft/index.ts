// POST { itemId } → { text }: a ready-to-send message (or a checklist) for acting on one item.
import { asCaller, cors, json } from "../_shared/supabase.ts";
import { askClaude, todayIn } from "../_shared/claude.ts";
import { CATS } from "../_shared/categories.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = await asCaller(req);
  if (!caller) return json({ error: "Sign in first." }, 401);

  const { itemId } = await req.json().catch(() => ({ itemId: "" }));
  const { data: x } = await caller.db.from("items").select("*").eq("id", itemId).single();
  if (!x) return json({ error: "Item not found." }, 404);
  const { data: profile } = await caller.db.from("profiles").select("timezone").eq("id", caller.userId).single();

  const amount = Number(x.amount)
    ? `$${x.amount}${x.per ? (x.per === "mo" ? " per month" : " per year") : ""}${x.dir === "owed" ? " owed to them" : x.dir === "cost" ? " charged to them" : ""}`
    : "n/a";
  const prompt = `Today is ${todayIn(profile?.timezone ?? "America/New_York")}.
Item: ${x.title}
Type: ${CATS[x.cat]?.[0] ?? x.cat}
From/company: ${x.vendor ?? "unknown"}
For: ${x.who ?? "n/a"}
Amount: ${amount}
When: ${x.starts_at ?? x.deadline ?? "no date known"}
Their note: ${x.step ?? "none"}

Write what they need to act on this today. If it is done by email (cancellation, refund or price adjustment, warranty claim, follow-up, a reply to a coach, teacher or colleague, sending promised work), write a short, polite, direct message with a subject line, under 160 words. If it is usually done on a website form (settlement, unclaimed property, recall, benefit claim), give a short checklist of where to go and what to have ready. Use [brackets] for unknown details. Never invent facts. Plain text only, no markdown.`;

  try {
    const text = await askClaude("You help a busy person act on items from their personal ledger of commitments.", prompt, 800);
    return json({ text });
  } catch (e) {
    console.error(e);
    return json({ error: "Couldn't write a draft right now." }, 502);
  }
});
