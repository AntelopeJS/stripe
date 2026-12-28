import Stripe from "stripe";
import { PaymentError } from "@antelopejs/interface-payment";
import type {
  Amount,
  Payment,
  PaymentRequest,
} from "@antelopejs/interface-payment";

import { GetAccount } from "./accounts";
import { ToPayment, WriteMetadata } from "./mapping";
import { AssertCurrency, ToStripeAmount } from "./amounts";
import { TranslateError, Translating } from "./errors";
import { MarkSubscriptionCharge } from "./subscription-marker";

const PAYMENT_ENTITY = { entity: "payment" as const };
const EXPAND_CHARGE = ["latest_charge"];

function assertConsistent(request: PaymentRequest): void {
  if (request.savePaymentMethod && request.offSession) {
    throw new PaymentError(
      "savePaymentMethod cannot be combined with offSession: a mandate can only be taken from a payer who is present",
    );
  }
  if (request.offSession && !request.paymentMethod) {
    throw new PaymentError(
      "An off-session payment needs a saved paymentMethod to charge",
    );
  }
  if (request.paymentMethod && !request.offSession && !request.returnUrl) {
    throw new PaymentError(
      "An on-session payment needs a returnUrl: the bank may ask the payer to authenticate",
    );
  }
  if (request.savePaymentMethod && !request.customer) {
    throw new PaymentError("savePaymentMethod requires a customer");
  }
}

function buildParams(
  request: PaymentRequest,
): Stripe.PaymentIntentCreateParams {
  const params: Stripe.PaymentIntentCreateParams = {
    amount: ToStripeAmount(request.amount),
    currency: request.amount.currency.toLowerCase(),
    metadata: WriteMetadata(request.reference, request.metadata),
    confirm: Boolean(request.paymentMethod),
  };
  if (request.authorizeOnly) params.capture_method = "manual";
  if (request.paymentMethod) params.payment_method = request.paymentMethod;
  if (request.customer) params.customer = request.customer;
  if (request.description) params.description = request.description;
  if (request.offSession) params.off_session = true;
  if (request.savePaymentMethod) params.setup_future_usage = "off_session";
  if (request.returnUrl && params.confirm) {
    return { ...params, return_url: request.returnUrl };
  }
  return {
    ...params,
    automatic_payment_methods: {
      enabled: true,
      allow_redirects: request.returnUrl ? "always" : "never",
    },
  };
}

/**
 * A card decline arrives as a thrown StripeCardError carrying the intent it
 * failed on. The contract reports that as a resolved Payment with status
 * `failed`, so that a synchronous decline and one that arrives later by webhook
 * are handled in the same place.
 */
function declinedPayment(
  error: Stripe.errors.StripeCardError,
): Payment | undefined {
  const intent = error.payment_intent;
  return intent ? ToPayment(intent) : undefined;
}

export async function CreatePayment(
  request: PaymentRequest,
  idempotencyKey: string,
  provider?: string,
): Promise<Payment> {
  assertConsistent(request);
  const { client } = GetAccount(provider);
  const params = buildParams(request);
  try {
    const intent = await client.paymentIntents.create(params, {
      idempotencyKey,
    });
    return ToPayment(intent);
  } catch (error) {
    const declined =
      error instanceof Stripe.errors.StripeCardError
        ? declinedPayment(error)
        : undefined;
    if (declined) {
      return declined;
    }
    throw TranslateError(error, request.paymentMethod ?? "", {
      ...PAYMENT_ENTITY,
      sent: params,
    });
  }
}

export async function GetPayment(
  id: string,
  provider?: string,
): Promise<Payment> {
  const { client } = GetAccount(provider);
  return Translating(id, PAYMENT_ENTITY, async () =>
    MarkSubscriptionCharge(
      client,
      ToPayment(
        await client.paymentIntents.retrieve(id, { expand: EXPAND_CHARGE }),
      ),
    ),
  );
}

export async function CapturePayment(
  id: string,
  idempotencyKey: string,
  amount?: Amount,
  provider?: string,
): Promise<Payment> {
  const { client } = GetAccount(provider);
  return Translating(id, PAYMENT_ENTITY, async () => {
    if (amount) await AssertCurrency(client, id, amount);
    await client.paymentIntents.capture(
      id,
      amount ? { amount_to_capture: ToStripeAmount(amount) } : {},
      { idempotencyKey },
    );
    return ToPayment(
      await client.paymentIntents.retrieve(id, { expand: EXPAND_CHARGE }),
    );
  });
}

export async function CancelPayment(
  id: string,
  idempotencyKey: string,
  provider?: string,
): Promise<Payment> {
  const { client } = GetAccount(provider);
  return Translating(id, PAYMENT_ENTITY, async () => {
    await client.paymentIntents.cancel(id, {}, { idempotencyKey });
    return ToPayment(
      await client.paymentIntents.retrieve(id, { expand: EXPAND_CHARGE }),
    );
  });
}
