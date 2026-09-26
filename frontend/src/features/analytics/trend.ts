export interface MonthBucket {
  key: string;
  label: string;
  count: number;
}

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });

/** How many items were created in each of the last `months` calendar months (oldest first), in local time. */
export function monthlyCounts(dates: string[], now: Date, months = 6): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: monthLabel.format(d), count: 0 });
  }
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const iso of dates) {
    const d = new Date(iso);
    const i = index.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i !== undefined) buckets[i]!.count += 1;
  }
  return buckets;
}
