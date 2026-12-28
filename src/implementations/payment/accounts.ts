import Stripe from "stripe";
import { PaymentError } from "@antelopejs/interface-payment";

export interface Account {
  client: Stripe;
  webhookSecret: string;
}

const accounts = new Map<string, Account>();
const DEFAULT_ACCOUNT = "";
/** Stand-ins this package has published where a signing secret belongs, so anyone can sign with them. */
const PUBLISHED_PLACEHOLDERS: ReadonlySet<string> = new Set([
  "your_stripe_webhook_secret",
  "REPLACE_VIA_ENV",
]);
const NO_SECRET = "";

/**
 * Registers the client and the signing secret of an account. A published
 * placeholder counts as no secret, and without one the Stripe SDK refuses every
 * delivery.
 */
export function RegisterAccount(
  name: string | undefined,
  client: Stripe,
  webhookSecret: string,
): void {
  accounts.set(name ?? DEFAULT_ACCOUNT, {
    client,
    webhookSecret: PUBLISHED_PLACEHOLDERS.has(webhookSecret)
      ? NO_SECRET
      : webhookSecret,
  });
}

export function ClearAccounts(): void {
  accounts.clear();
}

/**
 * Resolves the configured account a call should use.
 *
 * @param provider - Account name from the interface's trailing selector
 * @throws Error if the module was not configured with that account
 */
export function GetAccount(provider?: string): Account {
  const account = accounts.get(provider ?? DEFAULT_ACCOUNT);
  if (!account) {
    throw new PaymentError(
      provider
        ? `No Stripe account configured under "${provider}"`
        : "The Stripe module has no default account configured",
    );
  }
  return account;
}
