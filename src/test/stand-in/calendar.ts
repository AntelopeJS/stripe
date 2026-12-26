import type { Interval } from "./state";

const MILLIS_PER_SECOND = 1000;
const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

function addDays(from: Date, days: number): Date {
  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function addMonthsClamped(from: Date, months: number): Date {
  const date = new Date(from);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(from.getUTCDate(), date.getUTCDate()));
  return date;
}

const ADD: Record<Interval, (from: Date, count: number) => Date> = {
  day: addDays,
  week: (from, count) => addDays(from, count * DAYS_PER_WEEK),
  month: addMonthsClamped,
  year: (from, count) => addMonthsClamped(from, count * MONTHS_PER_YEAR),
};

/** The time `count` intervals after `anchor`, both in epoch seconds, on Stripe's UTC calendar. */
export function AddIntervals(
  anchor: number,
  interval: Interval,
  count: number,
): number {
  const from = new Date(anchor * MILLIS_PER_SECOND);
  return ADD[interval](from, count).getTime() / MILLIS_PER_SECOND;
}
