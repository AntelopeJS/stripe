import Stripe from "stripe";

import { StripeStandIn } from "./stand-in/server";

const IS_LIVE = process.env.ANTELOPE_STRIPE_TEST_MODE === "live";
const STAND_IN_KEY = "sk_test_stand_in";
const STAND_IN_HOST = "127.0.0.1";

function requireApiKey(): string {
  if (process.env.CI) {
    throw new Error(
      "Real Stripe tests are forbidden in CI; run pnpm test instead",
    );
  }
  const key = process.env.STRIPE_KEY;
  if (!key) {
    throw new Error(
      "STRIPE_KEY must be set to a Stripe test-mode secret key (sk_test_...) to run the suites against Stripe",
    );
  }
  if (!key.startsWith("sk_test_")) {
    throw new Error(
      "STRIPE_KEY is not a test-mode key; refusing to run the suites against live Stripe",
    );
  }
  return key;
}

export interface Target {
  apiKey: string;
  standInPort?: number;
  stop(): Promise<void>;
}

export async function StartTarget(): Promise<Target> {
  if (IS_LIVE) return { apiKey: requireApiKey(), stop: async () => undefined };
  const standIn = new StripeStandIn(STAND_IN_KEY);
  return {
    apiKey: STAND_IN_KEY,
    standInPort: await standIn.start(),
    stop: () => standIn.stop(),
  };
}

/** Client options that reach the stand-in on `port`, or Stripe itself without one. */
export function ClientOptions(port?: number | string): Stripe.StripeConfig {
  return port
    ? { protocol: "http", host: STAND_IN_HOST, port, maxNetworkRetries: 0 }
    : {};
}

/** A Stripe client on the target the test config started, for what the interfaces cannot reach. */
export function TestClient(): Stripe {
  return new Stripe(
    process.env.STRIPE_KEY ?? "",
    ClientOptions(process.env.STRIPE_STAND_IN_PORT),
  );
}
