import type Stripe from "stripe";

import { Found } from "./request";

const MILLIS_PER_SECOND = 1000;
export const BEFORE_ANCHOR = -1;

export interface TestCard {
  last4: string;
  attaches: boolean;
  charges: boolean;
}

export interface PaymentMethodRecord {
  id: string;
  created: number;
  customer: string | null;
  card: TestCard;
}

export interface CustomerRecord {
  id: string;
  created: number;
  email: string | null;
  name: string | null;
  metadata: Record<string, string>;
  clock: string | null;
}

export interface ChargeRecord {
  id: string;
  created: number;
  intent: string;
  isPaid: boolean;
  amount: number;
  currency: string;
  captured: number;
  refunded: number;
}

export interface IntentRecord {
  id: string;
  created: number;
  amount: number;
  currency: string;
  customer: string | null;
  method: string | null;
  description: string | null;
  metadata: Record<string, string>;
  isManual: boolean;
  status: Stripe.PaymentIntent.Status;
  charge: string | null;
  isDeclined: boolean;
}

export interface RefundRecord {
  id: string;
  created: number;
  intent: string;
  charge: string;
  amount: number;
  currency: string;
  reason: string | null;
  metadata: Record<string, string>;
}

export interface SessionRecord {
  id: string;
  created: number;
  customer: string | null;
  amount: number;
  currency: string;
  metadata: Record<string, string>;
}

export interface InvoiceRecord {
  id: string;
  created: number;
  subscription: string;
  amount: number;
  isPaid: boolean;
  intent: string | null;
}

export interface SubscriptionRecord {
  id: string;
  created: number;
  customer: string;
  method: string;
  description: string | null;
  metadata: Record<string, string>;
  amount: number;
  currency: string;
  product: string;
  interval: Interval;
  intervalCount: number;
  status: Stripe.Subscription.Status;
  trialEnd: number | null;
  anchor: number;
  periodsSinceAnchor: number;
  periodStart: number;
  invoice: string | null;
  isEnding: boolean;
  canceledAt: number | null;
  endedAt: number | null;
  comment: string | null;
}

export type Interval = "day" | "week" | "month" | "year";

export class Account {
  readonly customers = new Map<string, CustomerRecord>();
  readonly deletedCustomers = new Set<string>();
  readonly methods = new Map<string, PaymentMethodRecord>();
  readonly intents = new Map<string, IntentRecord>();
  readonly charges = new Map<string, ChargeRecord>();
  readonly refunds = new Map<string, RefundRecord>();
  readonly sessions = new Map<string, SessionRecord>();
  readonly products = new Set<string>();
  readonly subscriptions = new Map<string, SubscriptionRecord>();
  readonly invoices = new Map<string, InvoiceRecord>();
  /** The frozen time of each test clock, in epoch seconds. */
  readonly clocks = new Map<string, number>();

  /** The time in epoch seconds, on the customer's test clock when it has one. */
  now(customer?: string | null): number {
    const clock = customer && this.customers.get(customer)?.clock;
    return clock
      ? Found(this.clocks, "test clock", clock)
      : Math.floor(Date.now() / MILLIS_PER_SECOND);
  }
}
