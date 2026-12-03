import Stripe from "stripe";
import assert from "node:assert/strict";
import {
  GetClient,
  internal as stripeInternal,
} from "@antelopejs/interface-stripe";

import { SignedEvent } from "./signed-webhook";

const WATCHED_INTENT = "pi_watch";
const LOCAL_SECRET = "whsec_interface_stripe_local";

describe("[stripe] the Stripe-native interface still works", () => {
  it("publishes a live client, as it did before", async () => {
    const client = await GetClient();

    const payments = await client.invoicePayments.list({ invoice: "in_test" });

    assert.deepEqual(payments.data, []);
  });

  it("still carries intent changes over the shared event proxy", () => {
    const event = SignedEvent(
      "payment_intent.succeeded",
      {
        id: WATCHED_INTENT,
        object: "payment_intent",
        status: "succeeded",
        metadata: { payload: "order-7" },
      },
      LOCAL_SECRET,
    );
    assert.ok(event.type === "payment_intent.succeeded");
    const seen: string[] = [];
    const handler = (intent: Stripe.PaymentIntent) => {
      seen.push(intent.id);
    };
    stripeInternal.intentChanges.register(handler);

    try {
      stripeInternal.intentChanges.emit(event.data.object, { local: true });
    } finally {
      stripeInternal.intentChanges.unregister(handler);
    }

    assert.deepEqual(
      seen,
      [WATCHED_INTENT],
      "the intent-change proxy this module emits on must reach its handlers",
    );
  });
});
