// Keep CATS/AREAS in sync with supabase/functions/_shared/categories.ts
export const AREAS = {
  money: 'Money & admin',
  family: 'Family',
  travel: 'Travel',
  work: 'Work',
} as const;
export type Area = keyof typeof AREAS;

export const CATS: Record<string, [label: string, area: Area]> = {
  trial: ['Free trial', 'money'],
  sub: ['Subscription', 'money'],
  bill: ['Bill due', 'money'],
  refund: ['Refund window', 'money'],
  warranty: ['Warranty', 'money'],
  recall: ['Recall', 'money'],
  settle: ['Settlement', 'money'],
  unclaimed: ['Unclaimed money', 'money'],
  benefit: ['Benefit', 'money'],
  insure: ['Insurance', 'money'],
  expire: ['Expiration', 'money'],
  kids: ['Kids activity', 'family'],
  school: ['School', 'family'],
  appt: ['Appointment', 'family'],
  trip: ['Trip', 'travel'],
  lodging: ['Lodging payment', 'travel'],
  rental: ['Rental return', 'travel'],
  due: ['Work due date', 'work'],
  followup: ['Follow-up', 'work'],
  meeting: ['Meeting', 'work'],
};

export type Item = {
  id: string;
  title: string;
  vendor: string | null;
  cat: string;
  amount: number;
  per: 'mo' | 'yr' | null;
  dir: 'owed' | 'cost' | 'none';
  deadline: string | null; // YYYY-MM-DD
  starts_at: string | null; // YYYY-MM-DDTHH:MM:SS, user's local wall-clock time
  ends_at: string | null;
  location: string | null;
  who: string | null;
  rrule: string | null;
  step: string | null;
  status: 'open' | 'done' | 'dismissed';
  recovered: number;
  source: string | null;
  created_at: string;
};
export type NewItem = Omit<Item, 'id' | 'status' | 'recovered' | 'source' | 'created_at'>;

export const areaOf = (x: Pick<Item, 'cat'>): Area => CATS[x.cat]?.[1] ?? 'money';
export const catLabel = (x: Pick<Item, 'cat'>) => CATS[x.cat]?.[0] ?? 'Other';

const p2 = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const parseDate = (s: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};

/** The date that matters for sorting: event day or deadline. */
export const whenOf = (x: Pick<Item, 'starts_at' | 'deadline'>) => (x.starts_at ? x.starts_at.slice(0, 10) : x.deadline);
export const daysLeft = (x: Pick<Item, 'starts_at' | 'deadline'>) => {
  const d = parseDate(whenOf(x));
  return d ? Math.round((d.getTime() - startOfToday().getTime()) / 864e5) : null;
};

export function dueText(x: Item): string {
  const n = daysLeft(x);
  if (n === null) return 'No date';
  if (x.starts_at && n >= 0) return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
  if (n < 0) return `Overdue by ${-n} day${n === -1 ? '' : 's'}`;
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return `${n} days left`;
}

export const money = (n: number) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
export const yearly = (x: Item) => (x.per === 'mo' ? Number(x.amount) * 12 : Number(x.amount) || 0);

export function amountText(x: Pick<Item, 'amount' | 'dir' | 'per'>): string {
  if (!Number(x.amount)) return '';
  const sign = x.dir === 'owed' ? '+' : x.dir === 'cost' ? '−' : '';
  return `${sign}${money(x.amount)}${x.per ? '/' + x.per : ''}`;
}

export function whenText(x: Pick<Item, 'starts_at' | 'deadline'>): string {
  if (x.starts_at) {
    return new Date(x.starts_at.slice(0, 16)).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  }
  const d = parseDate(x.deadline);
  return d ? 'by ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
}

export function sortByWhen(a: Item, b: Item) {
  const p = daysLeft(a), q = daysLeft(b);
  return (p ?? 1e6) - (q ?? 1e6) || String(a.starts_at).localeCompare(String(b.starts_at));
}
