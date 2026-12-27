import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  type Amount,
  CapturePayment,
  CreateCheckoutSession,
  CreatePayment,
  GetPayment,
  type Payment,
  RefundPayment,
} from "@antelopejs/interface-payment";
import {
  CreateSubscription,
  GetSubscription,
} from "@antelopejs/interface-subscriptions";

import { TestClient } from "./target";

const SUITE_TIMEOUT = 60_000;
const TEST_METHOD = "pm_card_visa";
const RETURN_URL = "https://merchant.invalid/return";
const client = TestClient();

function key(): string {
  return `amounts-${randomUUID()}`;
}

function pay(amount: Amount, authorizeOnly = false): Promise<Payment> {
  return CreatePayment(
    {
      amount,
      reference: key(),
      paymentMethod: TEST_METHOD,
      offSession: true,
      authorizeOnly,
    },
    key(),
  );
}

describe("[stripe] currencies Stripe takes in hundredths of their minor unit", function () {
  this.timeout(SUITE_TIMEOUT);

  for (const currency of ["ISK", "UGX"]) {
    it(`charges and refunds the ${currency} amount asked for`, async () => {
      const payment = await pay({ value: 5000, currency });
      const refund = await RefundPayment(
        { payment: payment.id, amount: { value: 2000, currency } },
        key(),
      );
      const raw = await client.paymentIntents.retrieve(payment.id);
      const rawRefund = await client.refunds.retrieve(refund.id);

      assert.deepEqual([raw.amount, rawRefund.amount], [500_000, 200_000]);
      assert.deepEqual(payment.amount, { value: 5000, currency });
      assert.deepEqual(refund.amount, { value: 2000, currency });
      assert.deepEqual((await GetPayment(payment.id)).amountRefunded, {
        value: 2000,
        currency,
      });
    });
  }

  it("captures part of an ISK authorization", async () => {
    const { id } = await pay({ value: 5000, currency: "ISK" }, true);

    const captured = await CapturePayment(id, key(), {
      value: 3000,
      currency: "ISK",
    });

    assert.equal(captured.amountCaptured.value, 3000);
    const raw = await client.paymentIntents.retrieve(id);
    assert.equal(raw.amount_received, 300_000);
  });

  it("asks for the ISK amount in checkout and in a subscription", async () => {
    const amount = { value: 5000, currency: "ISK" };
    const session = await CreateCheckoutSession(
      {
        amount,
        reference: key(),
        successUrl: RETURN_URL,
        cancelUrl: RETURN_URL,
      },
      key(),
    );
    const rawSession = await client.checkout.sessions.retrieve(session.id);
    const customer = await client.customers.create({});
    const method = await client.paymentMethods.attach(TEST_METHOD, {
      customer: customer.id,
    });
    const subscription = await CreateSubscription(
      {
        amount,
        reference: key(),
        customer: customer.id,
        paymentMethod: method.id,
        interval: "month",
      },
      key(),
    );
    const raw = await client.subscriptions.retrieve(subscription.id);

    assert.equal(rawSession.amount_total, 500_000);
    assert.equal(raw.items.data[0]?.price.unit_amount, 500_000);
    assert.deepEqual((await GetSubscription(subscription.id)).amount, amount);
  });

  it("leaves a zero-decimal and a two-decimal currency as they are", async () => {
    for (const currency of ["JPY", "EUR"]) {
      const payment = await pay({ value: 5000, currency });
      const raw = await client.paymentIntents.retrieve(payment.id);
      assert.deepEqual([raw.amount, payment.amount.value], [5000, 5000]);
    }
  });
});

describe("[stripe] an amount in another currency than the payment's", function () {
  this.timeout(SUITE_TIMEOUT);

  it("is not refunded", async () => {
    const { id } = await pay({ value: 5000, currency: "EUR" });

    await assert.rejects(
      RefundPayment(
        { payment: id, amount: { value: 500, currency: "JPY" } },
        key(),
      ),
      { name: "PaymentError" },
    );
    assert.equal((await GetPayment(id)).amountRefunded.value, 0);
  });

  it("is not captured", async () => {
    const { id } = await pay({ value: 5000, currency: "EUR" }, true);

    await assert.rejects(
      CapturePayment(id, key(), { value: 500, currency: "JPY" }),
      { name: "PaymentError" },
    );
    assert.equal((await GetPayment(id)).status, "authorized");
  });
});

describe("[stripe] a payment created before the payer picks a method", () => {
  it("accepts the returnUrl the contract asks for", async () => {
    const payment = await CreatePayment(
      {
        amount: { value: 5000, currency: "EUR" },
        reference: key(),
        returnUrl: RETURN_URL,
      },
      key(),
    );

    assert.equal(payment.status, "pending");
  });
});
