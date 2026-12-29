import Stripe from "stripe";
import assert from "node:assert/strict";
import {
  CapturePayment,
  CreateCheckoutSession,
  CreateCustomer,
  CreatePayment,
  GetPayment,
  InvalidPaymentStateError,
  IsPaymentError,
  RefundPayment,
} from "@antelopejs/interface-payment";
import {
  GetSubscription,
  isSubscriptionError,
} from "@antelopejs/interface-subscriptions";

import { TranslateError } from "../implementations/payment/errors";

const EUR = "EUR";
const CHARGE_VALUE = 2500;
const TEST_METHOD = "pm_card_visa";
const REFUND_CONTEXT = { entity: "refund" as const, uncodedIsState: true };
const SUITE_TIMEOUT = 60_000;
const RETURN_URL = "https://merchant.invalid/return";

function key(): string {
  return `antelope-errors-${Math.random().toString(36).slice(2)}`;
}

function stripeError(
  Kind: new (raw: Stripe.StripeRawError) => Stripe.errors.StripeError,
  raw: Stripe.StripeRawError,
): Stripe.errors.StripeError {
  return new Kind({ message: "boom", ...raw });
}

describe("[stripe] translating provider errors", () => {
  it("does not report an outage as a permanent refusal", () => {
    const outages = [
      stripeError(Stripe.errors.StripeAuthenticationError, {
        type: "authentication_error",
      }),
      stripeError(Stripe.errors.StripeAPIError, { type: "api_error" }),
      stripeError(Stripe.errors.StripeRateLimitError, {
        type: "rate_limit_error",
      }),
    ];

    for (const outage of outages) {
      const translated = TranslateError(outage, "pi_x", REFUND_CONTEXT);
      assert.ok(
        IsPaymentError(translated),
        `${outage.constructor.name} must stay in the interface vocabulary`,
      );
      assert.notEqual(
        translated.name,
        "InvalidPaymentStateError",
        `${outage.constructor.name} is retryable and must not read as a refusal`,
      );
    }
  });

  it("still reports an uncoded invalid request as a state problem", () => {
    const rejected = stripeError(Stripe.errors.StripeInvalidRequestError, {
      type: "invalid_request_error",
    });

    assert.equal(
      TranslateError(rejected, "pi_x", REFUND_CONTEXT).name,
      "InvalidPaymentStateError",
    );
  });

  it("reports an identifier the provider cannot parse as not found", () => {
    const missing = stripeError(Stripe.errors.StripeInvalidRequestError, {
      type: "invalid_request_error",
      code: "resource_missing",
    });

    assert.equal(
      TranslateError(missing, "pi_x", { entity: "payment" }).name,
      "PaymentNotFoundError",
    );
  });

  for (const code of [
    "capture_charge_authorization_expired",
    "capture_unauthorized_payment",
    "charge_expired_for_capture",
    "charge_not_refundable",
    "refund_disputed_payment",
  ]) {
    it(`reports ${code} as a state problem`, () => {
      const refused = stripeError(Stripe.errors.StripeInvalidRequestError, {
        type: "invalid_request_error",
        code,
      });
      const translated = TranslateError(refused, "pi_x", { entity: "payment" });

      assert.equal(translated.name, "InvalidPaymentStateError");
    });
  }

  it("leaves a non-Stripe failure alone", () => {
    const failure = new TypeError("something else entirely");
    assert.equal(TranslateError(failure, "pi_x", REFUND_CONTEXT), failure);
  });
});

describe("[stripe] rejections the contract names", function () {
  this.timeout(SUITE_TIMEOUT);

  async function captured(): Promise<string> {
    const payment = await CreatePayment(
      {
        amount: { value: CHARGE_VALUE, currency: EUR },
        reference: key(),
        paymentMethod: TEST_METHOD,
        offSession: true,
      },
      key(),
    );
    assert.equal(payment.status, "succeeded");
    return payment.id;
  }

  it("reports an over-capture as a state problem, not a generic error", async () => {
    const authorized = await CreatePayment(
      {
        amount: { value: CHARGE_VALUE, currency: EUR },
        reference: key(),
        paymentMethod: TEST_METHOD,
        offSession: true,
        authorizeOnly: true,
      },
      key(),
    );
    assert.equal(authorized.status, "authorized");

    await assert.rejects(
      () =>
        CapturePayment(authorized.id, key(), {
          value: CHARGE_VALUE * 2,
          currency: EUR,
        }),
      InvalidPaymentStateError,
      "capturing more than was authorized is a state problem",
    );
  });

  it("refuses savePaymentMethod without a customer, before reaching Stripe", async () => {
    await assert.rejects(
      () =>
        CreatePayment(
          {
            amount: { value: CHARGE_VALUE, currency: EUR },
            reference: key(),
            paymentMethod: TEST_METHOD,
            savePaymentMethod: true,
            returnUrl: "https://merchant.invalid/return",
          },
          key(),
        ),
      (error) =>
        IsPaymentError(error) && /requires a customer/.test(error.message),
    );
  });

  it("refuses savePaymentMethod combined with offSession", async () => {
    await assert.rejects(
      () =>
        CreatePayment(
          {
            amount: { value: CHARGE_VALUE, currency: EUR },
            reference: key(),
            paymentMethod: TEST_METHOD,
            customer: "cus_irrelevant",
            offSession: true,
            savePaymentMethod: true,
          },
          key(),
        ),
      (error) => IsPaymentError(error) && /offSession/.test(error.message),
    );
  });

  it("reports an unconfigured provider selector in the interface vocabulary", async () => {
    await assert.rejects(
      () => GetPayment("pi_irrelevant", "no-such-account"),
      (error) => IsPaymentError(error) && /no-such-account/.test(error.message),
      "a misspelled account name must not escape as a bare Error",
    );
  });

  it("reports an unconfigured provider selector for subscriptions as a SubscriptionError", async () => {
    await assert.rejects(
      () => GetSubscription("sub_irrelevant", "no-such-account"),
      (error) =>
        isSubscriptionError(error) && /no-such-account/.test(error.message),
      "a misspelled account name must translate PaymentError into SubscriptionError",
    );
  });

  it("names the payment, not a refund, when the payment to refund is missing", async () => {
    await assert.rejects(RefundPayment({ payment: "pi_missing" }, key()), {
      name: "PaymentNotFoundError",
      message: "No such payment: pi_missing",
    });
  });

  it("preserves a refund reason Stripe has no field for", async () => {
    const payment = await captured();
    const refund = await RefundPayment(
      { payment, amount: { value: 100, currency: EUR }, reason: "other" },
      key(),
    );

    assert.equal(refund.metadata?.antelope_refund_reason, "other");
  });
});

describe("[stripe] a request that names a record Stripe does not have", function () {
  this.timeout(SUITE_TIMEOUT);
  const amount = { value: CHARGE_VALUE, currency: EUR };

  it("names the saved method a payment cannot find", async () => {
    const customer = await CreateCustomer({}, key());

    await assert.rejects(
      CreatePayment(
        {
          amount,
          reference: key(),
          customer: customer.id,
          paymentMethod: "pm_missing",
          offSession: true,
        },
        key(),
      ),
      {
        name: "CustomerNotFoundError",
        message: "No such payment method: pm_missing",
      },
    );
  });

  it("names the customer a payment cannot find, not its method", async () => {
    await assert.rejects(
      CreatePayment(
        {
          amount,
          reference: key(),
          customer: "cus_missing",
          paymentMethod: TEST_METHOD,
          offSession: true,
        },
        key(),
      ),
      {
        name: "CustomerNotFoundError",
        message: "No such customer: cus_missing",
      },
    );
  });

  it("names the customer a checkout session cannot find", async () => {
    await assert.rejects(
      CreateCheckoutSession(
        {
          amount,
          reference: key(),
          customer: "cus_missing",
          successUrl: RETURN_URL,
          cancelUrl: RETURN_URL,
        },
        key(),
      ),
      {
        name: "CustomerNotFoundError",
        message: "No such customer: cus_missing",
      },
    );
  });
});

describe("[stripe] charging a present payer without a returnUrl", () => {
  it("is refused before a payment exists, so the key still works", async () => {
    const request = {
      amount: { value: CHARGE_VALUE, currency: EUR },
      reference: key(),
      paymentMethod: TEST_METHOD,
    };
    const idempotencyKey = key();

    await assert.rejects(
      CreatePayment(request, idempotencyKey),
      (error) => IsPaymentError(error) && /returnUrl/.test(error.message),
    );
    const payment = await CreatePayment(
      { ...request, returnUrl: RETURN_URL },
      idempotencyKey,
    );

    assert.equal(payment.status, "succeeded");
  }).timeout(SUITE_TIMEOUT);
});
