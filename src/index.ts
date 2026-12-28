import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import * as payment from "@antelopejs/interface-payment";
import type { GetClient } from "@antelopejs/interface-redis";
import * as subscriptions from "@antelopejs/interface-subscriptions";
import { internal as internalv1 } from "@antelopejs/interface-stripe";
import {
  GetInterfaceInstances,
  ImplementInterface,
} from "@antelopejs/interface-core";

import { ReadRelay, RelayMessage } from "./relay";
import {
  ClearAccounts,
  GetAccount,
  RegisterAccount,
} from "./implementations/payment/accounts";

type RedisClient = Awaited<ReturnType<typeof GetClient>>;
type RedisModule = typeof import("@antelopejs/interface-redis");
type ApiModule = typeof import("@antelopejs/interface-api");

interface AccountConfig {
  apiKey: string;
  webhookSecret: string;
}

interface Config extends Stripe.StripeConfig {
  endpoint?: string;
  apiKey: string;
  webhookSecret: string;
  /**
   * Additional Stripe accounts, keyed by the name callers pass as the payment
   * interface's trailing `provider` selector. The top-level apiKey is the
   * default account, used when no selector is given.
   */
  accounts?: Record<string, AccountConfig>;
}

const PAYMENT_INTENT_CHANGES_CHANNEL = "stripe:payment_intent:webhooks";
const REDIS_INTERFACE = "@antelopejs/interface-redis";
const API_INTERFACE = "@antelopejs/interface-api";
const PROCESSED_MESSAGE_IDS_LIMIT = 1000;

let client: Stripe;
let stripeConfig: Config;
let redisClient: RedisClient;
let redisClientSubscriber: RedisClient | undefined;
const processedMessageIds = new Set<string>();

function clientOptions(config: Config): Stripe.StripeConfig {
  const options = { ...config };
  Reflect.deleteProperty(options, "endpoint");
  Reflect.deleteProperty(options, "apiKey");
  Reflect.deleteProperty(options, "webhookSecret");
  Reflect.deleteProperty(options, "accounts");
  return options;
}

function registerAccounts(config: Config, options: Stripe.StripeConfig): void {
  RegisterAccount(undefined, client, config.webhookSecret);
  for (const [name, account] of Object.entries(config.accounts ?? {})) {
    RegisterAccount(
      name,
      new Stripe(account.apiKey, options),
      account.webhookSecret,
    );
  }
}

export async function construct(config: Config): Promise<void> {
  stripeConfig = config;
  const options = clientOptions(config);
  client = new Stripe(stripeConfig.apiKey, options);
  registerAccounts(config, options);

  ImplementInterface(payment, await import("./implementations/payment"));
  ImplementInterface(
    subscriptions,
    await import("./implementations/subscriptions"),
  );

  if (!hasInterface(API_INTERFACE)) {
    process.stderr.write(
      `No module implements ${API_INTERFACE}; the built-in Stripe webhook endpoint is not mounted. ` +
        "Consumers of @antelopejs/interface-payment should call VerifyWebhook from their own route.\n",
    );
    return;
  }
  const api: ApiModule = await import("@antelopejs/interface-api");
  makeStripeController(api, stripeConfig.endpoint || "stripe");
}

export function destroy(): void {
  ClearAccounts();
}

/**
 * Redis carries payment intent changes between cluster instances. It is optional:
 * a module implementing the generic payment interface must not force every
 * payment consumer to run Redis, and an interface proxy queues rather than
 * throwing when nothing implements it, so an unconditional GetClient() hangs
 * start() forever instead of failing.
 */
function hasInterface(name: string): boolean {
  return GetInterfaceInstances(name).length > 0;
}

export async function start(): Promise<void> {
  internalv1.SetClient(client);

  if (!hasInterface(REDIS_INTERFACE)) {
    return;
  }

  const redis: RedisModule = await import("@antelopejs/interface-redis");
  redisClient = await redis.GetClient();

  redisClientSubscriber = redisClient.duplicate();
  redisClientSubscriber.on("message", handlePaymentIntentChangesMessage);
  await redisClientSubscriber.subscribe(PAYMENT_INTENT_CHANGES_CHANNEL);
}

export async function stop(): Promise<void> {
  void internalv1.UnsetClient();

  if (redisClientSubscriber) {
    redisClientSubscriber.removeListener(
      "message",
      handlePaymentIntentChangesMessage,
    );
    await redisClientSubscriber.unsubscribe(PAYMENT_INTENT_CHANGES_CHANNEL);
    await redisClientSubscriber.quit();
    redisClientSubscriber = undefined;
  }
}

async function relayPaymentIntentChange(message: string): Promise<void> {
  try {
    const relay = ReadRelay(message);
    if (processedMessageIds.has(relay.messageId)) {
      return;
    }
    const event = await client.webhooks.constructEventAsync(
      relay.payload,
      relay.signature,
      GetAccount().webhookSecret,
    );
    const object = event.data.object;
    if (object.object === "payment_intent") {
      internalv1.intentChanges.emit(object, { local: false });
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(
      `Failed to process payment intent change from Redis: ${reason}\n`,
    );
  }
}

function handlePaymentIntentChangesMessage(
  _channel: string,
  message: string,
): void {
  void relayPaymentIntentChange(message);
}

const makeStripeController = (api: ApiModule, path: string) => {
  const { Controller, HTTPResult, Parameter, Post, RawBody } = api;
  abstract class StripeController extends Controller(path) {
    @Post()
    async webhook(
      @RawBody() body: Buffer,
      @Parameter("stripe-signature", "header") signature: string,
    ) {
      const event = await client.webhooks
        .constructEventAsync(body, signature, GetAccount().webhookSecret)
        .catch(() => Promise.reject(new HTTPResult(403, "Unauthorized")));

      const object = event.data.object;

      if (object.object === "payment_intent") {
        internalv1.intentChanges.emit(object, { local: true });
        if (redisClient) {
          const messageId = uuidv4();
          processedMessageIds.add(messageId);
          if (processedMessageIds.size > PROCESSED_MESSAGE_IDS_LIMIT) {
            const iterator = processedMessageIds.values();
            const firstValue = iterator.next();
            if (firstValue.value) {
              processedMessageIds.delete(firstValue.value);
            }
          }

          await redisClient.publish(
            PAYMENT_INTENT_CHANGES_CHANNEL,
            RelayMessage(messageId, body, signature),
          );
        }
      }

      if (
        object.object === "source" &&
        object.status === "chargeable" &&
        object.metadata?.paymentIntentId
      ) {
        const paymentIntentId = object.metadata.paymentIntentId;
        const paymentIntent =
          await client.paymentIntents.retrieve(paymentIntentId);

        if (
          paymentIntent.status === "canceled" ||
          paymentIntent.status === "succeeded" ||
          paymentIntent.metadata.charge
        ) {
          return;
        }

        const charge = await client.charges.create(
          {
            source: object.id,
            amount: paymentIntent.amount,
            currency: paymentIntent.currency,
            metadata: {
              paymentIntentId: paymentIntent.id,
            },
          },
          {
            idempotencyKey: paymentIntent.metadata.payload ?? paymentIntentId,
          },
        );
        await client.paymentIntents.update(paymentIntentId, {
          metadata: {
            charge: charge.id,
          },
        });
      }
    }
  }
  return StripeController;
};
