// Receives every email sent or forwarded to <inbox_token>@<INBOUND_DOMAIN>.
// Built for Postmark's inbound webhook (JSON). Point Postmark's inbound webhook at:
//   https://<project>.supabase.co/functions/v1/inbound-email?key=<INBOUND_SECRET>
// Deploy with --no-verify-jwt (Postmark doesn't send a Supabase token).
import { admin, json } from "../_shared/supabase.ts";
import { extractItems, todayIn } from "../_shared/claude.ts";
import { sendPush } from "../_shared/push.ts";

const SECRET = Deno.env.get("INBOUND_SECRET") ?? "";
const DOMAIN = (Deno.env.get("INBOUND_DOMAIN") ?? "").toLowerCase();

type Addr = { Email?: string; MailboxHash?: string };
type Postmark = {
  From?: string;
  FromFull?: Addr;
  ToFull?: Addr[];
  CcFull?: Addr[];
  BccFull?: Addr[];
  OriginalRecipient?: string;
  Subject?: string;
  MessageID?: string;
  TextBody?: string;
  HtmlBody?: string;
};

function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

function inboxTokens(m: Postmark): string[] {
  const addrs = [...(m.ToFull ?? []), ...(m.CcFull ?? []), ...(m.BccFull ?? [])].map((a) => a.Email ?? "");
  if (m.OriginalRecipient) addrs.push(m.OriginalRecipient);
  return [...new Set(
    addrs
      .map((a) => a.toLowerCase().trim())
      .filter((a) => !DOMAIN || a.endsWith("@" + DOMAIN))
      .map((a) => a.split("@")[0].split("+")[0]),
  )].filter(Boolean);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!SECRET || new URL(req.url).searchParams.get("key") !== SECRET) return json({ error: "unauthorized" }, 401);

  let m: Postmark;
  try {
    m = await req.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }

  const db = admin();
  const tokens = inboxTokens(m);
  if (!tokens.length) return json({ ok: true, skipped: "no recipient" });
  const { data: profiles } = await db.from("profiles").select("id, timezone, push_token, inbox_token").in("inbox_token", tokens);
  if (!profiles?.length) return json({ ok: true, skipped: "unknown address" }); // 200 so the provider doesn't retry

  const from = m.FromFull?.Email ?? m.From ?? "";
  const subject = (m.Subject ?? "").slice(0, 300);
  const text = (m.TextBody?.trim() || htmlToText(m.HtmlBody ?? "")).slice(0, 60000);

  for (const p of profiles) {
    // Gmail sends a confirmation email when someone sets up automatic forwarding. Surface the code in the app.
    if (/forwarding-noreply@google\.com/i.test(from)) {
      const code = text.match(/Confirmation code:\s*(\d+)/i)?.[1] ?? null;
      await db.from("inbound_emails").insert({
        user_id: p.id, message_id: m.MessageID, from_address: from, subject, status: "gmail_confirmation",
        note: code ? `Gmail forwarding confirmation code: ${code}` : "Gmail sent a forwarding confirmation. Open the link in that email to confirm.",
      });
      if (p.push_token) {
        await sendPush([{ to: p.push_token, title: "Confirm Gmail forwarding", body: code ? `Your code is ${code}. Enter it in Gmail settings.` : "Open Fine Print to finish setup." }]);
      }
      continue;
    }

    try {
      const items = await extractItems(text, { today: todayIn(p.timezone), timezone: p.timezone, subject, from });
      let rows = items.map((it) => ({ ...it, user_id: p.id, source: "email", source_ref: m.MessageID ?? null }));
      // Skip anything already saved from this same email (providers retry webhooks).
      if (m.MessageID && rows.length) {
        const { data: existing } = await db.from("items").select("title").eq("user_id", p.id).eq("source_ref", m.MessageID);
        const seen = new Set((existing ?? []).map((r) => r.title.toLowerCase()));
        rows = rows.filter((r) => {
          const k = r.title.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      let added = 0;
      if (rows.length) {
        const { data, error } = await db.from("items").insert(rows).select("id");
        if (error) throw error;
        added = data?.length ?? 0;
      }
      await db.from("inbound_emails").insert({ user_id: p.id, message_id: m.MessageID, from_address: from, subject, items_found: added });
      if (added && p.push_token) {
        const first = rows[0].title;
        await sendPush([{
          to: p.push_token,
          title: added === 1 ? "1 new thing to track" : `${added} new things to track`,
          body: added === 1 ? first : `${first} and ${added - 1} more`,
          data: { screen: "index" },
        }]);
      }
    } catch (e) {
      console.error("inbound processing failed", e);
      await db.from("inbound_emails").insert({
        user_id: p.id, message_id: m.MessageID, from_address: from, subject, status: "failed", error: String(e).slice(0, 500),
      });
    }
  }
  return json({ ok: true });
});
