import type Stripe from "stripe";

import { AddIntervals } from "./calendar";
import { Found, Invalid } from "./request";
import { Lookup } from "../../implementations/fields";
import type { WireObject, WireValue } from "../wire";
import type {
  Account,
  ChargeRecord,
  CustomerRecord,
  IntentRecord,
  InvoiceRecord,
  PaymentMethodRecord,
  RefundRecord,
  SessionRecord,
  SubscriptionRecord,
} from "./state";

type Part<T> = T extends object ? { [K in keyof T]?: Part<T[K]> } : T;

const CARD_EXPIRY_MONTH = 12;
const CARD_EXPIRES_IN_YEARS = 3;
const SESSION_LIFETIME_S = 24 * 60 * 60;

export const DECLINE = {
  type: "card_error",
  code: "card_declined",
  decline_code: "generic_decline",
  message: "Your card was declined.",
} as const;

export function PeriodEnd(subscription: SubscriptionRecord): number {
  return AddIntervals(
    subscription.anchor,
    subscription.interval,
    subscription.intervalCount * (subscription.periodsSinceAnchor + 1),
  );
}

export function CustomerWire(customer: CustomerRecord): WireObject {
  return {
    id: customer.id,
    object: "customer",
    created: customer.created,
    email: customer.email,
    name: customer.name,
    metadata: customer.metadata,
    test_clock: customer.clock,
  } satisfies Part<Stripe.Customer>;
}

export function PaymentMethodWire(method: PaymentMethodRecord): WireObject {
  return {
    id: method.id,
    object: "payment_method",
    created: method.created,
    customer: method.customer,
    type: "card",
    card: {
      brand: "visa",
      last4: method.card.last4,
      exp_month: CARD_EXPIRY_MONTH,
      exp_year: new Date().getUTCFullYear() + CARD_EXPIRES_IN_YEARS,
    },
  } satisfies Part<Stripe.PaymentMethod>;
}

export function ChargeWire(charge: ChargeRecord): WireObject {
  return {
    id: charge.id,
    object: "charge",
    created: charge.created,
    amount: charge.amount,
    amount_captured: charge.captured,
    amount_refunded: charge.refunded,
    currency: charge.currency,
    payment_intent: charge.intent,
    status: charge.isPaid ? "succeeded" : "failed",
  } satisfies Part<Stripe.Charge>;
}

export function IntentWire(account: Account, intent: IntentRecord): WireObject {
  const captured = intent.charge
    ? Found(account.charges, "charge", intent.charge).captured
    : 0;
  return {
    id: intent.id,
    object: "payment_intent",
    created: intent.created,
    amount: intent.amount,
    amount_capturable: intent.status === "requires_capture" ? intent.amount : 0,
    amount_received: captured,
    capture_method: intent.isManual ? "manual" : "automatic_async",
    currency: intent.currency,
    customer: intent.customer,
    description: intent.description,
    last_payment_error: intent.isDeclined ? DECLINE : null,
    latest_charge: intent.charge,
    metadata: intent.metadata,
    next_action: null,
    payment_method: intent.method,
    status: intent.status,
  } satisfies Part<Stripe.PaymentIntent>;
}

export function RefundWire(refund: RefundRecord): WireObject {
  return {
    id: refund.id,
    object: "refund",
    created: refund.created,
    amount: refund.amount,
    charge: refund.charge,
    currency: refund.currency,
    metadata: refund.metadata,
    payment_intent: refund.intent,
    reason: refund.reason,
    status: "succeeded",
  } satisfies Part<Stripe.Refund>;
}

export function SessionWire(session: SessionRecord): WireObject {
  return {
    id: session.id,
    object: "checkout.session",
    created: session.created,
    amount_total: session.amount,
    currency: session.currency,
    customer: session.customer,
    expires_at: session.created + SESSION_LIFETIME_S,
    metadata: session.metadata,
    mode: "payment",
    payment_intent: null,
    payment_status: "unpaid",
    status: "open",
    url: `https://checkout.stripe.com/c/pay/${session.id}`,
  } satisfies Part<Stripe.Checkout.Session>;
}

export function SubscriptionWire(subscription: SubscriptionRecord): WireObject {
  return {
    id: subscription.id,
    object: "subscription",
    created: subscription.created,
    billing_cycle_anchor: subscription.anchor,
    cancel_at_period_end: subscription.isEnding,
    canceled_at: subscription.canceledAt,
    cancellation_details: {
      comment: subscription.comment,
      feedback: null,
      reason: subscription.canceledAt ? "cancellation_requested" : null,
    },
    collection_method: "charge_automatically",
    currency: subscription.currency,
    customer: subscription.customer,
    default_payment_method: subscription.method,
    description: subscription.description,
    ended_at: subscription.endedAt,
    items: {
      object: "list",
      data: [
        {
          object: "subscription_item",
          current_period_start: subscription.periodStart,
          current_period_end: PeriodEnd(subscription),
          price: {
            object: "price",
            currency: subscription.currency,
            product: subscription.product,
            recurring: {
              interval: subscription.interval,
              interval_count: subscription.intervalCount,
            },
            unit_amount: subscription.amount,
          },
        },
      ],
    },
    latest_invoice: subscription.invoice,
    metadata: subscription.metadata,
    status: subscription.status,
    trial_end: subscription.trialEnd,
  } satisfies Part<Stripe.Subscription>;
}

export function InvoiceWire(
  account: Account,
  invoice: InvoiceRecord,
): WireObject {
  const subscription = Found(
    account.subscriptions,
    "subscription",
    invoice.subscription,
  );
  return {
    id: invoice.id,
    object: "invoice",
    created: invoice.created,
    amount_due: invoice.amount,
    amount_paid: invoice.isPaid ? invoice.amount : 0,
    currency: subscription.currency,
    customer: subscription.customer,
    parent: {
      type: "subscription_details",
      subscription_details: {
        metadata: subscription.metadata,
        subscription: subscription.id,
      },
    },
    status: invoice.isPaid ? "paid" : "open",
  } satisfies Part<Stripe.Invoice>;
}

export function InvoicePaymentWires(invoice: InvoiceRecord): WireObject[] {
  if (!invoice.intent) return [];
  return [
    {
      id: invoice.id.replace(/^in_/, "inpay_"),
      object: "invoice_payment",
      created: invoice.created,
      amount_paid: invoice.isPaid ? invoice.amount : null,
      amount_requested: invoice.amount,
      invoice: invoice.id,
      payment: { type: "payment_intent", payment_intent: invoice.intent },
      status: invoice.isPaid ? "paid" : "open",
    } satisfies Part<Stripe.InvoicePayment>,
  ];
}

function isText(value: WireValue): value is string {
  return typeof value === "string";
}

function isObject(value: WireValue): value is WireObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Expansion = (account: Account, id: string) => WireObject;

function expandInvoice(account: Account, id: string): WireObject {
  return InvoiceWire(account, Found(account.invoices, "invoice", id));
}

const REFERENCES = {
  "checkout.session payment_intent": (account, id) =>
    IntentWire(account, Found(account.intents, "payment_intent", id)),
  "invoice_payment invoice": expandInvoice,
  "payment_intent latest_charge": (account, id) =>
    ChargeWire(Found(account.charges, "charge", id)),
  "subscription latest_invoice": expandInvoice,
} satisfies Record<string, Expansion>;

const INCLUDABLE = {
  "invoice payments": (account, id) => ({
    object: "list",
    data: InvoicePaymentWires(Found(account.invoices, "invoice", id)),
  }),
} satisfies Record<string, Expansion>;

function expandField(
  account: Account,
  holder: WireObject,
  field: string,
): void {
  const name = isText(holder.object) ? `${holder.object} ${field}` : field;
  const include = Lookup(INCLUDABLE, name);
  const reference = Lookup(REFERENCES, name);
  if (include && isText(holder.id)) {
    holder[field] = include(account, holder.id);
  } else if (reference) {
    const id = Lookup(holder, field);
    if (isText(id)) holder[field] = reference(account, id);
  } else {
    throw Invalid(`This property cannot be expanded (${field}).`);
  }
}

function expandPath(
  account: Account,
  value: WireValue,
  [field, ...rest]: string[],
): void {
  if (field === undefined) return;
  if (Array.isArray(value)) {
    for (const entry of value) expandPath(account, entry, [field, ...rest]);
    return;
  }
  if (!isObject(value)) return;
  const isListData = value.object === "list" && field === "data";
  if (!isListData && !isObject(Lookup(value, field))) {
    expandField(account, value, field);
  }
  expandPath(account, Lookup(value, field), rest);
}

/** Fills in the fields a request names in `expand`, as in `latest_invoice.payments`. */
export function Expand(
  account: Account,
  wire: WireObject,
  paths: string[],
): WireObject {
  for (const path of paths) expandPath(account, wire, path.split("."));
  return wire;
}
