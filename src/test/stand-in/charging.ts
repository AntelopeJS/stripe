import { NewId } from "./request";
import type {
  Account,
  ChargeRecord,
  IntentRecord,
  PaymentMethodRecord,
} from "./state";

export interface ChargeOutcome {
  intent: IntentRecord;
  charge: ChargeRecord;
}

type IntentFields = Pick<IntentRecord, "amount" | "currency" | "created"> &
  Partial<IntentRecord>;

export function NewIntent(
  account: Account,
  fields: IntentFields,
): IntentRecord {
  const intent: IntentRecord = {
    id: NewId("pi"),
    customer: null,
    method: null,
    description: null,
    metadata: {},
    isManual: false,
    status: "requires_payment_method",
    charge: null,
    isDeclined: false,
    ...fields,
  };
  account.intents.set(intent.id, intent);
  return intent;
}

export function ChargeCard(
  account: Account,
  intent: IntentRecord,
  method: PaymentMethodRecord,
): ChargeOutcome {
  const isPaid = method.card.charges;
  const charge: ChargeRecord = {
    id: NewId("ch"),
    created: intent.created,
    intent: intent.id,
    isPaid,
    amount: intent.amount,
    currency: intent.currency,
    captured: isPaid && !intent.isManual ? intent.amount : 0,
    refunded: 0,
  };
  account.charges.set(charge.id, charge);
  intent.charge = charge.id;
  intent.isDeclined = !isPaid;
  if (isPaid) {
    intent.method = method.id;
    intent.status = intent.isManual ? "requires_capture" : "succeeded";
  }
  return { intent, charge };
}
