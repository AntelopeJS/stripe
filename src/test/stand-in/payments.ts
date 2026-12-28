import type { WireObject } from "../wire";
import { ChargeCard, NewIntent } from "./charging";
import { CustomerOf, FindOrCreateMethod } from "./customers";
import { Found, Invalid, NewId, type Params, StandInError } from "./request";
import {
  ChargeWire,
  DECLINE,
  IntentWire,
  RefundWire,
  SessionWire,
} from "./render";
import type {
  Account,
  IntentRecord,
  PaymentMethodRecord,
  RefundRecord,
  SessionRecord,
} from "./state";

const INTENT = "payment_intent";
const NEVER = "never";
const OFF_SESSION = "off_session";
const MANUAL = "manual";
const CURRENCY = /^[a-z]{3}$/;
const CANCELABLE: ReadonlySet<string> = new Set([
  "requires_payment_method",
  "requires_capture",
]);

export function CurrencyOf(params: Params, name: string): string {
  const currency = params.required(name);
  if (!CURRENCY.test(currency)) {
    throw Invalid(`Invalid currency: ${currency}`, undefined, name);
  }
  return currency;
}

export function AmountOf(params: Params, name: string): number {
  const amount = params.requiredInteger(name);
  if (amount < 1) {
    throw Invalid(
      "Invalid positive integer",
      "parameter_invalid_integer",
      name,
    );
  }
  return amount;
}

function refuseWithoutConfirm(isConfirmed: boolean, names: string[]): void {
  const [name] = names;
  if (isConfirmed || name === undefined) return;
  throw Invalid(
    `The parameter \`${name}\` cannot be passed when creating a PaymentIntent unless \`confirm\` is set to true.`,
    undefined,
    name,
  );
}

interface Confirmation {
  isConfirmed: boolean;
  savesMethod: boolean;
}

function readConfirmation(params: Params): Confirmation {
  const isConfirmed = params.flag("confirm");
  const returnUrl = params.text("return_url");
  const isOffSession = params.flag("off_session");
  const isAutomatic = params.flag("automatic_payment_methods[enabled]");
  const redirects = params.text("automatic_payment_methods[allow_redirects]");
  const usage = params.text("setup_future_usage");
  refuseWithoutConfirm(isConfirmed, [
    ...(returnUrl ? ["return_url"] : []),
    ...(isOffSession ? ["off_session"] : []),
  ]);
  const cannotRedirect = isAutomatic && redirects === NEVER;
  if (isConfirmed && !returnUrl && !cannotRedirect) {
    throw Invalid(
      "This PaymentIntent is configured to accept payment methods enabled in your Dashboard. Because some of these payment methods might redirect your customer off of your page, you must provide a `return_url`.",
    );
  }
  if (usage && isOffSession) {
    throw Invalid(
      "You cannot confirm with `off_session=true` when `setup_future_usage` is also set on the PaymentIntent.",
    );
  }
  return { isConfirmed, savesMethod: usage === OFF_SESSION };
}

function assertChargeable(
  method: PaymentMethodRecord,
  customer: string | null,
): void {
  if (method.customer && method.customer !== customer) {
    throw Invalid(
      `The PaymentMethod ${method.id} belongs to the customer ${method.customer}, who must be named on the PaymentIntent.`,
      undefined,
      "payment_method",
    );
  }
}

function declined(
  account: Account,
  intent: IntentRecord,
  method: PaymentMethodRecord,
): StandInError {
  return new StandInError(402, {
    ...DECLINE,
    charge: intent.charge,
    payment_intent: IntentWire(account, intent),
    payment_method: { id: method.id, object: "payment_method" },
  });
}

export function CreateIntent(account: Account, params: Params): WireObject {
  const amount = AmountOf(params, "amount");
  const currency = CurrencyOf(params, "currency");
  const named = params.text("customer");
  const customer = named ? CustomerOf(account, named, "customer").id : null;
  const { isConfirmed, savesMethod } = readConfirmation(params);
  const methodId = params.text("payment_method");
  const method = methodId
    ? FindOrCreateMethod(account, methodId, "payment_method")
    : undefined;
  if (method) assertChargeable(method, customer);
  const intent = NewIntent(account, {
    amount,
    currency,
    customer,
    created: account.now(customer),
    description: params.text("description") ?? null,
    metadata: params.metadata(),
    isManual: params.text("capture_method") === MANUAL,
  });
  if (!isConfirmed) return IntentWire(account, intent);
  if (!method) {
    throw Invalid(
      "You cannot confirm this PaymentIntent because it's missing a payment method.",
      "payment_intent_unexpected_state",
    );
  }
  const { charge } = ChargeCard(account, intent, method);
  if (!charge.isPaid) throw declined(account, intent, method);
  if (savesMethod && customer) method.customer = customer;
  return IntentWire(account, intent);
}

function intentOf(
  account: Account,
  id: string,
  param = "intent",
): IntentRecord {
  return Found(account.intents, INTENT, id, param);
}

export function GetIntent(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return IntentWire(account, intentOf(account, id));
}

function unexpectedState(intent: IntentRecord, verb: string): StandInError {
  return Invalid(
    `This PaymentIntent could not be ${verb} because it has a status of ${intent.status}.`,
    "payment_intent_unexpected_state",
  );
}

export function CaptureIntent(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  const intent = intentOf(account, id);
  const amount = params.integer("amount_to_capture") ?? intent.amount;
  if (intent.status !== "requires_capture" || !intent.charge) {
    throw unexpectedState(intent, "captured");
  }
  if (amount > intent.amount) {
    throw Invalid(
      `The amount to capture ${amount} is greater than the capturable amount ${intent.amount}.`,
      "amount_too_large",
      "amount_to_capture",
    );
  }
  Found(account.charges, "charge", intent.charge).captured = amount;
  intent.status = "succeeded";
  return IntentWire(account, intent);
}

export function CancelIntent(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  const intent = intentOf(account, id);
  if (!CANCELABLE.has(intent.status)) throw unexpectedState(intent, "canceled");
  intent.status = "canceled";
  return IntentWire(account, intent);
}

export function GetCharge(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return ChargeWire(Found(account.charges, "charge", id));
}

export function CreateRefund(account: Account, params: Params): WireObject {
  const intent = intentOf(account, params.required(INTENT), INTENT);
  const charge = intent.charge && account.charges.get(intent.charge);
  if (!charge || charge.captured === 0) {
    throw Invalid(
      `This PaymentIntent (${intent.id}) does not have a successful charge to refund.`,
    );
  }
  const remaining = charge.captured - charge.refunded;
  if (remaining === 0) {
    throw Invalid(
      `Charge ${charge.id} has already been refunded.`,
      "charge_already_refunded",
    );
  }
  const amount = params.integer("amount") ?? remaining;
  if (amount > remaining) {
    throw Invalid(
      `Refund amount (${amount}) is greater than charge amount (${remaining})`,
      undefined,
      "amount",
    );
  }
  charge.refunded += amount;
  const refund: RefundRecord = {
    id: NewId("re"),
    created: account.now(),
    intent: intent.id,
    charge: charge.id,
    amount,
    currency: intent.currency,
    reason: params.text("reason") ?? null,
    metadata: params.metadata(),
  };
  account.refunds.set(refund.id, refund);
  return RefundWire(refund);
}

export function GetRefund(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return RefundWire(Found(account.refunds, "refund", id));
}

const PRICE = "line_items[0][price_data]";

export function CreateSession(account: Account, params: Params): WireObject {
  params.only("mode", "payment");
  params.only("managed_payments[enabled]", "false");
  params.only("line_items[0][quantity]", "1");
  params.required(`${PRICE}[product_data][name]`);
  params.required("success_url");
  params.required("cancel_url");
  const metadata = params.metadata();
  for (const [key, value] of Object.entries(metadata)) {
    params.only(`payment_intent_data[metadata][${key}]`, value);
  }
  const named = params.text("customer");
  const session: SessionRecord = {
    id: NewId("cs_test"),
    created: account.now(),
    customer: named ? CustomerOf(account, named, "customer").id : null,
    amount: AmountOf(params, `${PRICE}[unit_amount]`),
    currency: CurrencyOf(params, `${PRICE}[currency]`),
    metadata,
  };
  account.sessions.set(session.id, session);
  return SessionWire(session);
}

export function GetSession(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  return SessionWire(Found(account.sessions, "checkout.session", id));
}
