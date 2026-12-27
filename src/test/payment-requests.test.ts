import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CreatePayment } from "@antelopejs/interface-payment";

const RETURN_URL = "https://merchant.invalid/return";

function key(): string {
  return `requests-${randomUUID()}`;
}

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
