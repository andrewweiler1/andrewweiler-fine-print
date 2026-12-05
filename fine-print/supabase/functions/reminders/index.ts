// Daily morning digest push: what starts today, what's due in the next 3 days, what's overdue.
// Runs hourly from pg_cron (see supabase/schedule.sql) and sends to each user when it is ~7am for them.
import { admin, json } from "../_shared/supabase.ts";
import { todayIn } from "../_shared/claude.ts";
import { sendPush } from "../_shared/push.ts";

const SECRET = Deno.env.get("CRON_SECRET") ?? "";
const SEND_HOUR = 7;

function hourIn(tz: string): number {
  try {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  } catch {
    return -1;
  }
}
const addDays = (d: string, n: number) => {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-cron-secret") !== SECRET) return json({ error: "unauthorized" }, 401);
  const force = new URL(req.url).searchParams.get("force") === "1";
  const db = admin();
  const { data: profiles } = await db.from("profiles").select("id, timezone, push_token").not("push_token", "is", null);

  const messages: { to: string; title: string; body: string }[] = [];
  for (const p of profiles ?? []) {
    if (!force && hourIn(p.timezone) !== SEND_HOUR) continue;
    const today = todayIn(p.timezone);
    const { data: items } = await db.from("items")
      .select("title, deadline, starts_at, rrule")
      .eq("user_id", p.id).eq("status", "open")
      .or(`deadline.lte.${addDays(today, 3)},and(starts_at.gte.${today}T00:00,starts_at.lt.${addDays(today, 1)}T00:00)`);
    const list = (items ?? []).filter((x) => x.starts_at || x.deadline);
    if (!list.length) continue;

    const overdue = list.filter((x) => !x.starts_at && x.deadline && x.deadline < today);
    const todayEvents = list.filter((x) => x.starts_at?.startsWith(today));
    const dueSoon = list.filter((x) => !x.starts_at && x.deadline && x.deadline >= today);
    const parts = [
      todayEvents.length ? `Today: ${todayEvents.map((x) => `${x.title} at ${x.starts_at!.slice(11, 16)}`).join("; ")}` : "",
      dueSoon.length ? `Due soon: ${dueSoon.map((x) => x.title).join("; ")}` : "",
      overdue.length ? `Overdue: ${overdue.length}` : "",
    ].filter(Boolean);
    const n = list.length;
    messages.push({ to: p.push_token!, title: n === 1 ? "1 thing needs you" : `${n} things need you`, body: parts.join(" · ").slice(0, 230) });
  }
  await sendPush(messages);
  return json({ sent: messages.length });
});
