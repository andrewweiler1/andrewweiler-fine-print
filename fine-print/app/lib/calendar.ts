import type { Item } from './model';
import { functionsUrl } from './supabase';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const p2 = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const compact = (s: string) => s.replace(/[-:]/g, '').slice(0, 13) + '00'; // 2026-12-05T17:30 → 20261205T173000

type Ev = { allDay: boolean; s: string; e: string; title: string };
export function toEvent(x: Item): Ev | null {
  if (x.starts_at) {
    const s = x.starts_at.slice(0, 16);
    const e = x.ends_at ? x.ends_at.slice(0, 16) : local(new Date(new Date(s).getTime() + 36e5));
    return { allDay: false, s, e, title: x.title };
  }
  if (x.deadline) {
    const [y, m, d] = x.deadline.split('-').map(Number);
    const next = new Date(y, m - 1, d + 1);
    return { allDay: true, s: x.deadline, e: local(next).slice(0, 10), title: 'Due: ' + x.title };
  }
  return null;
}

const details = (x: Item) =>
  [x.step, x.who ? 'For: ' + x.who : '', x.vendor ? 'From: ' + x.vendor : ''].filter(Boolean).join('\n');

const qs = (o: Record<string, string>) =>
  Object.entries(o).filter(([, v]) => v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');

/** One-off "add this event" links. */
export function googleEventLink(x: Item): string | null {
  const v = toEvent(x);
  if (!v) return null;
  const dates = v.allDay ? `${v.s.replace(/-/g, '')}/${v.e.replace(/-/g, '')}` : `${compact(v.s)}/${compact(v.e)}`;
  return 'https://calendar.google.com/calendar/render?' + qs({
    action: 'TEMPLATE', text: v.title, dates, details: details(x), location: x.location ?? '',
    ctz: v.allDay ? '' : tz, recur: x.rrule ? 'RRULE:' + x.rrule : '',
  });
}
export function outlookEventLink(x: Item, host: 'outlook.office.com' | 'outlook.live.com'): string | null {
  const v = toEvent(x);
  if (!v) return null;
  return `https://${host}/calendar/0/deeplink/compose?` + qs({
    path: '/calendar/action/compose', rru: 'addevent', subject: v.title,
    startdt: v.allDay ? v.s : v.s + ':00', enddt: v.allDay ? v.e : v.e + ':00',
    body: details(x), location: x.location ?? '', allday: String(v.allDay),
  });
}

/** The private feed, subscribed once. */
export function feedUrls(calendarToken: string) {
  const https = `${functionsUrl}/calendar?t=${calendarToken}`;
  const webcal = https.replace(/^https?:/, 'webcal:');
  return {
    https,
    apple: webcal, // iOS and macOS open webcal: links straight into Calendar's subscribe sheet
    google: 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(webcal),
    outlook: 'https://outlook.live.com/calendar/0/addfromweb?' + qs({ url: https, name: 'Fine Print' }),
    outlookWork: 'https://outlook.office.com/calendar/0/addfromweb?' + qs({ url: https, name: 'Fine Print' }),
  };
}
