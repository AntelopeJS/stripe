import type { WireObject } from "../wire";
import { CurrencyOf } from "./payments";
import { BillPeriod, EndNow, RunUntil } from "./lifecycle";
import { CustomerOf, RemoveCustomer, SavedMethodOf } from "./customers";
import {
  Found,
  Invalid,
  Missing,
  NewId,
  type Params,
  StandInError,
} from "./request";
import {
  DECLINE,
  InvoicePaymentWires,
  InvoiceWire,
  SubscriptionWire,
} from "./render";
import {
  type Account,
  BEFORE_ANCHOR,
  type Interval,
  type SubscriptionRecord,
} from "./state";

const PRICE = "items[0][price_data]";
const INTERVALS: readonly Interval[] = ["day", "week", "month", "year"];
const SUBSCRIPTION = "subscription";
const METHOD = "default_payment_method";
const CLOCK = "test_helpers.test_clock";

function intervalOf(params: Params, name: string): Interval {
  const value = params.required(name);
  const interval = INTERVALS.find((entry) => entry === value);
  if (!interval) {
    throw Invalid(
      `Invalid ${name}: must be one of day, month, week, or year`,
      undefined,
      name,
    );
  }
  return interval;
}

function countOf(params: Params, name: string): number {
  const count = params.integer(name) ?? 1;
  if (count < 1) {
    throw Invalid(
      "Invalid positive integer",
      "parameter_invalid_integer",
      name,
    );
  }
  return count;
}

function futureTime(
  params: Params,
  name: string,
  now: number,
): number | undefined {
  const time = params.integer(name);
  if (time !== undefined && time <= now) {
    throw Invalid(
      "Invalid timestamp: must be an integer Unix timestamp in the future.",
      undefined,
      name,
    );
  }
  return time;
}

function readSubscription(
  account: Account,
  params: Params,
): SubscriptionRecord {
  params.only("payment_behavior", "error_if_incomplete");
  params.only("off_session", "true");
  const customer = CustomerOf(account, params.required("customer"), "customer");
  const method = SavedMethodOf(
    account,
    customer.id,
    params.required(METHOD),
    METHOD,
  );
  const now = account.now(customer.id);
  const trialEnd = futureTime(params, "trial_end", now);
  const billingAnchor = futureTime(params, "billing_cycle_anchor", now);
  if (billingAnchor !== undefined) params.only("proration_behavior", "none");
  const firstCharge = trialEnd ?? billingAnchor;
  const product = params.required(`${PRICE}[product]`);
  if (!account.products.has(product)) {
    throw Missing("product", product, `${PRICE}[product]`);
  }
  return {
    id: NewId("sub"),
    created: now,
    customer: customer.id,
    method: method.id,
    description: params.text("description") ?? null,
    metadata: params.metadata(),
    amount: params.requiredInteger(`${PRICE}[unit_amount]`),
    currency: CurrencyOf(params, `${PRICE}[currency]`),
    product,
    interval: intervalOf(params, `${PRICE}[recurring][interval]`),
    intervalCount: countOf(params, `${PRICE}[recurring][interval_count]`),
    status: trialEnd === undefined ? "active" : "trialing",
    trialEnd: trialEnd ?? null,
    anchor: firstCharge ?? now,
    periodsSinceAnchor: firstCharge === undefined ? 0 : BEFORE_ANCHOR,
    periodStart: now,
    invoice: null,
    isEnding: false,
    canceledAt: null,
    endedAt: null,
    comment: null,
  };
}

function openTrial(account: Account, subscription: SubscriptionRecord): void {
  const id = NewId("in");
  account.invoices.set(id, {
    id,
    created: subscription.created,
    subscription: subscription.id,
    amount: 0,
    isPaid: true,
    intent: null,
  });
  subscription.invoice = id;
}

function chargeFirstPeriod(
  account: Account,
  subscription: SubscriptionRecord,
): void {
  const { intent, charge } = BillPeriod(account, subscription);
  if (charge.isPaid) return;
  intent.status = "canceled";
  if (subscription.invoice) account.invoices.delete(subscription.invoice);
  throw new StandInError(402, { ...DECLINE, charge: charge.id });
}

export function CreateSubscription(
  account: Account,
  params: Params,
): WireObject {
  const subscription = readSubscription(account, params);
  if (subscription.trialEnd !== null) openTrial(account, subscription);
  if (subscription.periodsSinceAnchor === 0)
    chargeFirstPeriod(account, subscription);
  account.subscriptions.set(subscription.id, subscription);
  return SubscriptionWire(subscription);
}

function subscriptionOf(account: Account, id: string): SubscriptionRecord {
  return Found(account.subscriptions, SUBSCRIPTION, id);
}

export function GetSubscription(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return SubscriptionWire(subscriptionOf(account, id));
}

export function ListSubscriptions(
  account: Account,
  params: Params,
): WireObject[] {
  params.only("status", "all");
  const { id } = CustomerOf(account, params.required("customer"), "customer");
  return [...account.subscriptions.values()]
    .filter((subscription) => subscription.customer === id)
    .map(SubscriptionWire);
}

export function UpdateSubscription(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  const subscription = subscriptionOf(account, id);
  if (subscription.endedAt !== null) {
    throw Invalid(
      "A canceled subscription can only update its cancellation_details and metadata.",
      "invalid_canceled_subscription_fields",
    );
  }
  const method = params.text(METHOD);
  if (method) {
    subscription.method = SavedMethodOf(
      account,
      subscription.customer,
      method,
      METHOD,
    ).id;
  }
  if (params.flag("cancel_at_period_end")) {
    subscription.isEnding = true;
    subscription.canceledAt = account.now(subscription.customer);
  }
  return SubscriptionWire(subscription);
}

export function CancelSubscription(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  const subscription = subscriptionOf(account, id);
  if (subscription.endedAt !== null) throw Missing(SUBSCRIPTION, id);
  subscription.comment = params.text("cancellation_details[comment]") ?? null;
  EndNow(subscription, account.now(subscription.customer));
  return SubscriptionWire(subscription);
}

export function GetInvoice(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return InvoiceWire(account, Found(account.invoices, "invoice", id));
}

export function ListInvoicePayments(
  account: Account,
  params: Params,
): WireObject[] {
  const invoice = params.text("invoice");
  const intent = params.text("payment[payment_intent]");
  if (intent) params.only("payment[type]", "payment_intent");
  return [...account.invoices.values()]
    .filter((entry) => !invoice || entry.id === invoice)
    .filter((entry) => !intent || entry.intent === intent)
    .flatMap(InvoicePaymentWires);
}

function productWire(id: string, isActive = true): WireObject {
  return { id, object: "product", active: isActive };
}

export function CreateProduct(account: Account, params: Params): WireObject {
  params.required("name");
  const id = params.text("id") ?? NewId("prod");
  if (account.products.has(id)) {
    throw Invalid("Product already exists.", "resource_already_exists", "id");
  }
  account.products.add(id);
  return productWire(id);
}

export function UpdateProduct(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  if (!account.products.has(id)) throw Missing("product", id);
  return productWire(id, params.flag("active"));
}

function clockWire(id: string, time: number, status = "ready"): WireObject {
  return { id, object: CLOCK, frozen_time: time, status };
}

export function CreateClock(account: Account, params: Params): WireObject {
  const id = NewId("clock");
  const time = params.requiredInteger("frozen_time");
  account.clocks.set(id, time);
  return clockWire(id, time);
}

export function GetClock(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return clockWire(id, Found(account.clocks, CLOCK, id));
}

function customersOn(account: Account, clock: string): string[] {
  return [...account.customers.values()]
    .filter((customer) => customer.clock === clock)
    .filter((customer) => !account.deletedCustomers.has(customer.id))
    .map((customer) => customer.id);
}

export function AdvanceClock(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  const time = params.requiredInteger("frozen_time");
  if (time <= Found(account.clocks, CLOCK, id)) {
    throw Invalid(
      "The time to advance to must be after the clock's frozen time.",
      undefined,
      "frozen_time",
    );
  }
  account.clocks.set(id, time);
  const customers = new Set(customersOn(account, id));
  for (const subscription of account.subscriptions.values()) {
    if (customers.has(subscription.customer)) {
      RunUntil(account, subscription, time);
    }
  }
  return clockWire(id, time, "advancing");
}

export function DeleteClock(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  Found(account.clocks, CLOCK, id);
  for (const customer of customersOn(account, id)) {
    RemoveCustomer(account, customer);
  }
  return { id, object: CLOCK, deleted: true };
}
