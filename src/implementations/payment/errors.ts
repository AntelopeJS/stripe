import Stripe from "stripe";
import {
  CustomerNotFoundError,
  type CustomerEntity,
  InvalidPaymentStateError,
  type PaymentEntity,
  PaymentError,
  PaymentNotFoundError,
} from "@antelopejs/interface-payment";

import { Lookup } from "../fields";

const RESOURCE_MISSING = "resource_missing";

const STATE_CODES = new Set([
  "amount_too_large",
  "amount_too_small",
  "capture_charge_authorization_expired",
  "capture_unauthorized_payment",
  "payment_intent_unexpected_state",
  "charge_already_captured",
  "charge_already_refunded",
  "charge_disputed",
  "charge_expired_for_capture",
  "charge_not_refundable",
  "refund_disputed_payment",
  "payment_intent_incompatible_payment_method",
  "setup_intent_unexpected_state",
]);

export interface ErrorContext {
  /** What a `resource_missing` refers to for the call being made. */
  entity: PaymentEntity | CustomerEntity;
  /**
   * Whether an `invalid_request_error` carrying no code at all is a state
   * problem for this call. Stripe leaves the refund endpoint's amount errors
   * uncoded ("Refund amount is greater than charge amount"), so the calling
   * operation has to say what an uncoded rejection means for it.
   */
  uncodedIsState?: boolean;
  /** The records the call named, under the parameters Stripe reports them by. */
  sent?: { customer?: string; payment_method?: string };
}

const ENTITY_BY_PARAM = {
  customer: "customer",
  payment_method: "payment method",
} satisfies Record<string, CustomerEntity>;

const CUSTOMER_ENTITIES = new Set<string>(["customer", "payment method"]);

function isCustomerEntity(
  entity: PaymentEntity | CustomerEntity,
): entity is CustomerEntity {
  return CUSTOMER_ENTITIES.has(entity);
}

function notFound(
  { code, param = "" }: Stripe.errors.StripeError,
  id: string,
  { entity, sent = {} }: ErrorContext,
): PaymentError {
  const sentEntity = Lookup(ENTITY_BY_PARAM, param);
  const sentId = Lookup(sent, param);
  if (sentEntity && sentId) {
    return new CustomerNotFoundError(sentId, sentEntity, code);
  }
  if (isCustomerEntity(entity)) {
    return new CustomerNotFoundError(id, entity, code);
  }
  return new PaymentNotFoundError(id, entity, code);
}

/**
 * An uncoded rejection only counts as a state problem when Stripe answered it as
 * an invalid request. Authentication failures, API errors and connection
 * failures also carry no code, and reporting one of those as "this payment
 * cannot be refunded" turns a retryable outage into a permanent refusal. The
 * SDK's class tells them apart by HTTP status; Stripe's own `type` does not,
 * because a refused API key is an `invalid_request_error` too.
 */
function isState(
  error: Stripe.errors.StripeError,
  context: ErrorContext,
): boolean {
  if (error.code && STATE_CODES.has(error.code)) {
    return true;
  }
  return (
    Boolean(context.uncodedIsState) &&
    !error.code &&
    error instanceof Stripe.errors.StripeInvalidRequestError
  );
}

/**
 * Translates a Stripe error into the interface's error vocabulary.
 *
 * An error that is not one the contract names is rethrown as a {@link PaymentError}
 * carrying Stripe's own code, rather than being forced into a category it does
 * not belong to.
 *
 * @param error - The thrown value, which may not be a Stripe error at all
 * @param id - The identifier the call was made against, for the message, unless
 *   Stripe names one of `context.sent` as the missing record
 * @param context - What a missing resource and an uncoded rejection mean here
 */
export function TranslateError<Cause>(
  error: Cause,
  id: string,
  context: ErrorContext,
): Cause | PaymentError {
  if (!(error instanceof Stripe.errors.StripeError)) {
    return error;
  }
  if (error.code === RESOURCE_MISSING) {
    return notFound(error, id, context);
  }
  if (isState(error, context)) {
    return new InvalidPaymentStateError(
      error.message ?? "The payment is not in a state that allows this",
      undefined,
      error.code,
    );
  }
  return new PaymentError(
    error.message ?? "Stripe rejected the call",
    error.code,
  );
}

/**
 * Runs a Stripe call, translating any error it raises.
 */
export async function Translating<T>(
  id: string,
  context: ErrorContext,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw TranslateError(error, id, context);
  }
}
