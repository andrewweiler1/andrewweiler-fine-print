// A private calendar feed per user: GET /functions/v1/calendar?t=<calendar_token>
// Subscribe once in Apple Calendar, Google Calendar or Outlook; new items appear as they arrive.
// Deploy with --no-verify-jwt (calendar apps can't send a Supabase token; the long random token is the key).
import { admin } from "../_shared/supabase.ts";
import { CATS } from "../_shared/categories.ts";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const compact = (s: string) => s.replace(/[-:]/g, "").slice(0, 15).padEnd(15, "0"); // 2026-12-05T17:30:00 → 20261205T173000
const nextDay = (d: string) => {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};
// RFC 5545 lines must be folded at 75 octets.
const fold = (line: string) => {
  const out: string[] = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 74;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 74) cut--;
    out.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut);
  }
  out.push(rest);
  return out.join("\r\n");
};

type Row = {
  id: string; title: string; vendor: string | null; cat: string; amount: number; dir: string; deadline: string | null;
  starts_at: string | null; ends_at: string | null; location: string | null; who: string | null; rrule: string | null; step: string | null; updated_at: string;
};

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (token.length < 20) return new Response("Not found", { status: 404 });

  const db = admin();
  const { data: profile } = await db.from("profiles").select("id, timezone").eq("calendar_token", token).single();
  if (!profile) return new Response("Not found", { status: 404 });

  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const { data } = await db.from("items")
    .select("id,title,vendor,cat,amount,dir,deadline,starts_at,ends_at,location,who,rrule,step,updated_at")
    .eq("user_id", profile.id).eq("status", "open")
    .or(`starts_at.gte.${since},deadline.gte.${since},rrule.not.is.null`)
    .limit(1000);

  const stamp = compact(new Date().toISOString());
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Fine Print//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Fine Print", `X-WR-TIMEZONE:${profile.timezone}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];
  for (const x of (data ?? []) as Row[]) {
    if (!x.starts_at && !x.deadline) continue;
    const desc = [
      x.step, x.who ? `For: ${x.who}` : "", x.vendor ? `From: ${x.vendor}` : "",
      Number(x.amount) ? `${x.dir === "owed" ? "Owed to you" : "Amount"}: $${x.amount}` : "", `Type: ${CATS[x.cat]?.[0] ?? x.cat}`,
    ].filter(Boolean).join("\n");
    lines.push("BEGIN:VEVENT", `UID:${x.id}@fineprint`, `DTSTAMP:${stamp}Z`, `LAST-MODIFIED:${compact(x.updated_at)}Z`);
    if (x.starts_at) {
      const end = x.ends_at ?? new Date(new Date(x.starts_at + "Z").getTime() + 36e5).toISOString().slice(0, 19);
      lines.push(`DTSTART;TZID=${profile.timezone}:${compact(x.starts_at)}`, `DTEND;TZID=${profile.timezone}:${compact(end)}`, `SUMMARY:${esc(x.title)}`);
      if (x.rrule) lines.push(`RRULE:${x.rrule}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${x.deadline!.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${nextDay(x.deadline!).replace(/-/g, "")}`, `SUMMARY:${esc("Due: " + x.title)}`, "TRANSP:TRANSPARENT");
    }
    if (desc) lines.push(`DESCRIPTION:${esc(desc)}`);
    if (x.location) lines.push(`LOCATION:${esc(x.location)}`);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(x.title)}`, `TRIGGER:${x.starts_at ? "-PT1H" : "-PT15H"}`, "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "max-age=900" },
  });
});
