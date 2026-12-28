import assert from "node:assert/strict";
import { GetClient } from "@antelopejs/interface-stripe";

describe("[stripe] the Stripe-native interface still works", () => {
  it("publishes a live client, as it did before", async () => {
    const client = await GetClient();

    const payments = await client.invoicePayments.list({ invoice: "in_test" });

    assert.deepEqual(payments.data, []);
  });
});
