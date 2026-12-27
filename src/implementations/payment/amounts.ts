import Stripe from "stripe";
import { type Amount, PaymentError } from "@antelopejs/interface-payment";

/**
 * Currencies without a subunit that Stripe still takes with two decimals: it
 * reads `500` as 5 ISK. See "Special cases" on docs.stripe.com/currencies.
 */
const SENT_IN_HUNDREDTHS: ReadonlySet<string> = new Set(["ISK", "UGX"]);
const HUNDREDTHS = 100;

function stripeUnits(currency: string): number {
  return SENT_IN_HUNDREDTHS.has(currency.toUpperCase()) ? HUNDREDTHS : 1;
}

/** The integer Stripe expects for an amount in minor units. */
export function ToStripeAmount(amount: Amount): number {
  return amount.value * stripeUnits(amount.currency);
}

/** The amount in minor units behind an integer Stripe reports. */
export function ToMinorUnits(value: number, currency: string): Amount {
  return {
    value: value / stripeUnits(currency),
    currency: currency.toUpperCase(),
  };
}

/**
 * Refuses an amount in another currency than the payment's. Stripe takes a bare
 * integer to capture or refund, and reads it in the payment's own currency.
 *
 * @throws PaymentError if the currencies differ
 */
export async function AssertCurrency(
  client: Stripe,
  payment: string,
  amount: Amount,
): Promise<void> {
  const { currency } = await client.paymentIntents.retrieve(payment);
  if (currency.toUpperCase() !== amount.currency.toUpperCase()) {
    throw new PaymentError(
      `Payment ${payment} is in ${currency.toUpperCase()}, not in ${amount.currency}`,
    );
  }
}
