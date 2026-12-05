import { ymd, type NewItem } from './model';

const plus = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const nextDow = (dow: number, hm: string) => {
  const d = new Date();
  d.setDate(d.getDate() + (((dow - d.getDay() + 7) % 7) || 7));
  return `${ymd(d)}T${hm}:00`;
};
const base = { vendor: null, amount: 0, per: null, dir: 'none', deadline: null, starts_at: null, ends_at: null, location: null, who: null, rrule: null, step: null } as const;

/** Invented examples for trying the app. */
export function sampleItems(): (NewItem & { source: string })[] {
  const fsa = ymd(new Date(new Date().getFullYear(), 11, 31));
  const rows: Partial<NewItem>[] = [
    { title: 'Soccer practice, U10 Thunder', vendor: 'Coach Rivera', cat: 'kids', who: 'Maya', starts_at: nextDow(2, '17:30'), ends_at: nextDow(2, '19:00'), rrule: 'FREQ=WEEKLY;BYDAY=TU,TH', location: 'Riverside Park, Field 3', step: 'Bring shin guards and a full water bottle.' },
    { title: 'Tournament game vs. Eagles', vendor: 'Thunder team parents', cat: 'kids', who: 'Maya', starts_at: nextDow(6, '09:00'), ends_at: nextDow(6, '10:30'), location: 'Westside Sports Complex', step: 'Arrive 45 minutes early. You signed up for snacks.' },
    { title: 'Field trip permission slip and fee', vendor: 'Ms. Ortiz, Lincoln Elementary', cat: 'school', who: 'Leo', amount: 15, dir: 'cost', deadline: plus(4), step: 'Sign and send it back with $15 cash.' },
    { title: 'Return the rental car', vendor: 'Summit Car Rental', cat: 'rental', starts_at: `${plus(6)}T10:00:00`, location: 'Airport return lot', step: 'Refuel first. Returning after 10:29 adds a full day.' },
    { title: 'Balance due on lake cabin', vendor: 'Pine Hollow Rentals', cat: 'lodging', amount: 640, dir: 'cost', deadline: plus(17), step: 'The remaining 50% charges that day, and it is also the last day to cancel for a refund.' },
    { title: 'Send Q4 freight budget to finance', vendor: 'Dana Kim', cat: 'due', deadline: plus(5), step: "You told Dana you'd have it to her by Friday." },
    { title: 'Follow up on carrier rate proposal', vendor: 'Northline Logistics', cat: 'followup', deadline: plus(2), step: 'No reply to your last email. Nudge them.' },
    { title: 'Free trial converts to paid', vendor: 'Streamly Plus', cat: 'trial', amount: 15.99, per: 'mo', dir: 'cost', deadline: plus(3), step: 'Cancel before the trial ends, or keep it on purpose.' },
    { title: 'Price dropped on your jacket', vendor: 'TrailMax Outfitters', cat: 'refund', amount: 40, dir: 'owed', deadline: plus(9), step: 'Ask for a price adjustment. They match within 14 days of purchase.' },
    { title: 'FSA balance expires', vendor: 'Employer benefits plan', cat: 'benefit', amount: 340, dir: 'owed', deadline: fsa, step: 'Submit eligible receipts or spend the balance before the plan year ends.' },
  ];
  return rows.map((r) => ({ ...base, ...r, source: 'sample' }) as NewItem & { source: string });
}
