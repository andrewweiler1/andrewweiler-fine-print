// Keep in sync with app/lib/model.ts
export const AREAS = {
  money: "Money & admin",
  family: "Family",
  travel: "Travel",
  work: "Work",
} as const;
export type Area = keyof typeof AREAS;

export const CATS: Record<string, [label: string, area: Area]> = {
  trial: ["Free trial", "money"],
  sub: ["Subscription", "money"],
  bill: ["Bill due", "money"],
  refund: ["Refund window", "money"],
  warranty: ["Warranty", "money"],
  recall: ["Recall", "money"],
  settle: ["Settlement", "money"],
  unclaimed: ["Unclaimed money", "money"],
  benefit: ["Benefit", "money"],
  insure: ["Insurance", "money"],
  expire: ["Expiration", "money"],
  kids: ["Kids activity", "family"],
  school: ["School", "family"],
  appt: ["Appointment", "family"],
  trip: ["Trip", "travel"],
  lodging: ["Lodging payment", "travel"],
  rental: ["Rental return", "travel"],
  due: ["Work due date", "work"],
  followup: ["Follow-up", "work"],
  meeting: ["Meeting", "work"],
};
