import type { WireObject } from "../wire";
import { EndNow } from "./lifecycle";
import { Lookup } from "../../implementations/fields";
import { CustomerWire, PaymentMethodWire } from "./render";
import {
  Found,
  Invalid,
  Missing,
  NewId,
  type Params,
  StandInError,
} from "./request";
import type {
  Account,
  CustomerRecord,
  PaymentMethodRecord,
  TestCard,
} from "./state";

const VISA: TestCard = { last4: "4242", attaches: true, charges: true };

const TEST_CARDS = {
  pm_card_visa: VISA,
  pm_card_chargeDeclined: { last4: "0002", attaches: false, charges: false },
  pm_card_chargeCustomerFail: { last4: "0341", attaches: true, charges: false },
  tok_visa: VISA,
} satisfies Record<string, TestCard>;

export function CustomerOf(
  account: Account,
  id: string,
  param?: string,
): CustomerRecord {
  if (account.deletedCustomers.has(id)) throw Missing("customer", id, param);
  return Found(account.customers, "customer", id, param);
}

function newMethod(account: Account, card: TestCard): PaymentMethodRecord {
  const method = {
    id: NewId("pm"),
    created: account.now(),
    customer: null,
    card,
  };
  account.methods.set(method.id, method);
  return method;
}

export function FindOrCreateMethod(
  account: Account,
  id: string,
  param?: string,
): PaymentMethodRecord {
  const card = Lookup(TEST_CARDS, id);
  return card
    ? newMethod(account, card)
    : Found(account.methods, "PaymentMethod", id, param);
}

export function SavedMethodOf(
  account: Account,
  customer: string,
  id: string,
  param: string,
): PaymentMethodRecord {
  const method = Found(account.methods, "PaymentMethod", id, param);
  if (method.customer !== customer) {
    throw Invalid(
      `The payment method ${id} must be attached to the customer ${customer}.`,
      undefined,
      param,
    );
  }
  return method;
}

export function CreateCustomer(account: Account, params: Params): WireObject {
  const clock = params.text("test_clock") ?? null;
  const customer: CustomerRecord = {
    id: NewId("cus"),
    created: clock
      ? Found(account.clocks, "test clock", clock, "test_clock")
      : account.now(),
    email: params.text("email") ?? null,
    name: params.text("name") ?? null,
    metadata: params.metadata(),
    clock,
  };
  account.customers.set(customer.id, customer);
  return CustomerWire(customer);
}

export function GetCustomer(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  if (account.deletedCustomers.has(id)) {
    return { id, object: "customer", deleted: true };
  }
  return CustomerWire(CustomerOf(account, id));
}

export function RemoveCustomer(account: Account, id: string): void {
  CustomerOf(account, id);
  for (const subscription of account.subscriptions.values()) {
    if (subscription.customer === id && subscription.endedAt === null) {
      EndNow(subscription, account.now(id));
    }
  }
  for (const method of account.methods.values()) {
    if (method.customer === id) account.methods.delete(method.id);
  }
  account.deletedCustomers.add(id);
}

export function DeleteCustomer(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  RemoveCustomer(account, id);
  return { id, object: "customer", deleted: true };
}

export function ListPaymentMethods(
  account: Account,
  params: Params,
): WireObject[] {
  const { id } = CustomerOf(account, params.required("customer"), "customer");
  return [...account.methods.values()]
    .filter((method) => method.customer === id)
    .map(PaymentMethodWire);
}

export function CreatePaymentMethod(
  account: Account,
  params: Params,
): WireObject {
  params.only("type", "card");
  const token = params.required("card[token]");
  const card = Lookup(TEST_CARDS, token);
  if (!card) throw Missing("token", token, "card[token]");
  return PaymentMethodWire(newMethod(account, card));
}

export function AttachPaymentMethod(
  account: Account,
  params: Params,
  id: string,
): WireObject {
  const customer = CustomerOf(account, params.required("customer"), "customer");
  const method = FindOrCreateMethod(account, id);
  if (!method.card.attaches) {
    throw new StandInError(402, {
      type: "card_error",
      code: "card_declined",
      message: "Your card was declined.",
    });
  }
  method.customer = customer.id;
  return PaymentMethodWire(method);
}

export function DetachPaymentMethod(
  account: Account,
  _params: Params,
  id: string,
): WireObject {
  const method = Found(account.methods, "PaymentMethod", id);
  if (!method.customer) {
    throw Invalid(
      "The payment method you provided is not attached to a customer so detachment is impossible.",
    );
  }
  method.customer = null;
  return PaymentMethodWire(method);
}
