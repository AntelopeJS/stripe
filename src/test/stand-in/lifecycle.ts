import { Found, NewId } from "./request";
import { PeriodEnd } from "./render";
import { ChargeCard, type ChargeOutcome, NewIntent } from "./charging";
import type { Account, InvoiceRecord, SubscriptionRecord } from "./state";

function end(subscription: SubscriptionRecord, at: number): void {
  subscription.status = "canceled";
  subscription.endedAt = at;
}

export function EndNow(subscription: SubscriptionRecord, now: number): void {
  subscription.isEnding = false;
  subscription.canceledAt = now;
  end(subscription, now);
}

export function BillPeriod(
  account: Account,
  subscription: SubscriptionRecord,
): ChargeOutcome {
  const intent = NewIntent(account, {
    amount: subscription.amount,
    currency: subscription.currency,
    customer: subscription.customer,
    created: subscription.periodStart,
  });
  const method = Found(account.methods, "PaymentMethod", subscription.method);
  const outcome = ChargeCard(account, intent, method);
  const invoice: InvoiceRecord = {
    id: NewId("in"),
    created: subscription.periodStart,
    subscription: subscription.id,
    amount: subscription.amount,
    isPaid: outcome.charge.isPaid,
    intent: intent.id,
  };
  account.invoices.set(invoice.id, invoice);
  subscription.invoice = invoice.id;
  return outcome;
}

function passPeriodEnd(
  account: Account,
  subscription: SubscriptionRecord,
): void {
  const boundary = PeriodEnd(subscription);
  if (subscription.isEnding) {
    end(subscription, boundary);
    return;
  }
  subscription.periodsSinceAnchor += 1;
  subscription.periodStart = boundary;
  const { charge } = BillPeriod(account, subscription);
  subscription.status = charge.isPaid ? "active" : "past_due";
}

export function RunUntil(
  account: Account,
  subscription: SubscriptionRecord,
  now: number,
): void {
  while (subscription.endedAt === null && PeriodEnd(subscription) <= now) {
    passPeriodEnd(account, subscription);
  }
}
