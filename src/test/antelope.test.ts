import { defineConfig } from "@antelopejs/interface-core/config";

import { ClientOptions, StartTarget, type Target } from "./target";

const TEST_METHOD = "pm_card_visa";
const TEST_METHOD_DECLINED = "pm_card_chargeDeclined";
const TEST_CURRENCY = "EUR";

/**
 * The signing secret the module is configured with for tests.
 *
 * The shared conformance suite only ever exercises the path where verification
 * must fail, because it has no endpoint to receive a genuine delivery at.
 * `webhook-events.test.ts` uses this secret with Stripe's own
 * `generateTestHeaderString` to sign real payloads, which is how the success
 * path — and the event normalisation behind it — gets covered at all.
 */
const TEST_WEBHOOK_SECRET = "whsec_conformance_suite_never_signs_with_this";

let target: Target | undefined;

export default defineConfig({
  name: "stripe-test",
  cacheFolder: ".antelope/cache",
  modules: {
    local: { source: { type: "local", path: "." } },
    redis: {
      source: { type: "local", path: "node_modules/@antelopejs/redis" },
      config: { useMock: true },
    },
  },
  test: {
    folder: "dist/test",
    async setup() {
      target = await StartTarget();
      const { apiKey, standInPort } = target;
      process.env.ANTELOPE_PAYMENT_TEST_METHOD = TEST_METHOD;
      process.env.ANTELOPE_PAYMENT_TEST_METHOD_DECLINED = TEST_METHOD_DECLINED;
      process.env.ANTELOPE_PAYMENT_TEST_CURRENCY = TEST_CURRENCY;
      process.env.STRIPE_TEST_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
      process.env.STRIPE_KEY = apiKey;
      process.env.STRIPE_STAND_IN_PORT = String(standInPort ?? "");
      return {
        modules: {
          local: {
            config: {
              ...ClientOptions(standInPort),
              apiKey,
              webhookSecret: TEST_WEBHOOK_SECRET,
            },
          },
        },
      };
    },
    async cleanup() {
      await target?.stop();
    },
  },
});
