import { createHash } from "node:crypto";
import type { AddressInfo } from "node:net";
import { text } from "node:stream/consumers";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";

import { Account } from "./state";
import { Expand } from "./render";
import * as payments from "./payments";
import * as customers from "./customers";
import type { WireObject } from "../wire";
import * as subscriptions from "./subscriptions";
import { Invalid, Params, StandInError } from "./request";

type Handler = (
  account: Account,
  params: Params,
  id: string,
) => WireObject | WireObject[];

interface Route {
  method: string;
  pattern: RegExp;
  handle: Handler;
}

interface Answer {
  status: number;
  body: WireObject;
}

interface Replay extends Answer {
  fingerprint: string;
}

const HOST = "127.0.0.1";
const LIST_LIMIT = 10;
const LONGEST_PAGE = 100;
const REFUSED = 400;
const NOT_FOUND = 404;

const ROUTES: Route[] = (
  [
    ["POST", "/customers", customers.CreateCustomer],
    ["GET", "/customers/:id", customers.GetCustomer],
    ["DELETE", "/customers/:id", customers.DeleteCustomer],
    ["GET", "/payment_methods", customers.ListPaymentMethods],
    ["POST", "/payment_methods", customers.CreatePaymentMethod],
    ["POST", "/payment_methods/:id/attach", customers.AttachPaymentMethod],
    ["POST", "/payment_methods/:id/detach", customers.DetachPaymentMethod],
    ["POST", "/payment_intents", payments.CreateIntent],
    ["GET", "/payment_intents/:id", payments.GetIntent],
    ["POST", "/payment_intents/:id/capture", payments.CaptureIntent],
    ["POST", "/payment_intents/:id/cancel", payments.CancelIntent],
    ["GET", "/charges/:id", payments.GetCharge],
    ["POST", "/refunds", payments.CreateRefund],
    ["GET", "/refunds/:id", payments.GetRefund],
    ["POST", "/checkout/sessions", payments.CreateSession],
    ["GET", "/checkout/sessions/:id", payments.GetSession],
    ["POST", "/products", subscriptions.CreateProduct],
    ["POST", "/products/:id", subscriptions.UpdateProduct],
    ["POST", "/subscriptions", subscriptions.CreateSubscription],
    ["GET", "/subscriptions", subscriptions.ListSubscriptions],
    ["GET", "/subscriptions/:id", subscriptions.GetSubscription],
    ["POST", "/subscriptions/:id", subscriptions.UpdateSubscription],
    ["DELETE", "/subscriptions/:id", subscriptions.CancelSubscription],
    ["GET", "/invoices/:id", subscriptions.GetInvoice],
    ["GET", "/invoice_payments", subscriptions.ListInvoicePayments],
    ["POST", "/test_helpers/test_clocks", subscriptions.CreateClock],
    ["GET", "/test_helpers/test_clocks/:id", subscriptions.GetClock],
    ["DELETE", "/test_helpers/test_clocks/:id", subscriptions.DeleteClock],
    [
      "POST",
      "/test_helpers/test_clocks/:id/advance",
      subscriptions.AdvanceClock,
    ],
  ] satisfies [string, string, Handler][]
).map(([method, path, handle]) => ({
  method,
  pattern: new RegExp(`^/v1${path.replace(":id", "([^/]+)")}$`),
  handle,
}));

function pageOf(entries: WireObject[], params: Params): WireObject {
  const limit = params.integer("limit") ?? LIST_LIMIT;
  if (limit < 1 || limit > LONGEST_PAGE) {
    throw Invalid(
      `This value must be between 1 and ${LONGEST_PAGE}.`,
      "parameter_invalid_integer",
      "limit",
    );
  }
  const after = params.text("starting_after");
  const newestFirst = [...entries].reverse();
  const start = after
    ? newestFirst.findIndex((entry) => entry.id === after) + 1
    : 0;
  return {
    object: "list",
    data: newestFirst.slice(start, start + limit),
    has_more: newestFirst.length > start + limit,
  };
}

function isTcpAddress(
  address: string | AddressInfo | null,
): address is AddressInfo {
  return typeof address === "object" && address !== null;
}

function send(response: ServerResponse, { status, body }: Answer): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function answerOf(run: () => WireObject): Answer {
  try {
    return { status: 200, body: run() };
  } catch (error) {
    if (!(error instanceof StandInError)) throw error;
    return { status: error.status, body: error.body };
  }
}

/** A local HTTP server that answers the part of Stripe's API this module and its tests use. */
export class StripeStandIn {
  private readonly account = new Account();
  private readonly replays = new Map<string, Replay>();
  private readonly server: Server;

  constructor(private readonly apiKey: string) {
    this.server = createServer((message, response) => {
      void this.respond(message, response);
    });
  }

  async start(): Promise<number> {
    await new Promise<void>((resolve) => {
      this.server.listen(0, HOST, resolve);
    });
    const address = this.server.address();
    if (!isTcpAddress(address)) throw new Error("The stand-in has no port");
    return address.port;
  }

  async stop(): Promise<void> {
    await new Promise((resolve) => {
      this.server.close(resolve);
      this.server.closeAllConnections();
    });
  }

  private async respond(
    message: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const raw = await text(message);
    const url = new URL(message.url ?? "/", `http://${HOST}`);
    try {
      send(response, this.answer(message, url, raw));
    } catch (error) {
      const detail = error instanceof Error ? error.stack : String(error);
      send(response, {
        status: 500,
        body: {
          error: { type: "api_error", message: `Stand-in fault: ${detail}` },
        },
      });
    }
  }

  private answer(message: IncomingMessage, url: URL, raw: string): Answer {
    if (message.headers.authorization !== `Bearer ${this.apiKey}`) {
      return {
        status: 401,
        body: {
          error: {
            type: "invalid_request_error",
            message: "Invalid API Key provided",
          },
        },
      };
    }
    const run = () => answerOf(() => this.route(message, url, raw));
    const key = message.headers["idempotency-key"];
    return message.method === "POST" && key
      ? this.idempotent(String(key), `${url.pathname}?${raw}`, run)
      : run();
  }

  private idempotent(key: string, request: string, run: () => Answer): Answer {
    const fingerprint = createHash("sha256").update(request).digest("hex");
    const previous = this.replays.get(key);
    if (previous && previous.fingerprint !== fingerprint) {
      return {
        status: REFUSED,
        body: {
          error: {
            type: "idempotency_error",
            message: `Keys for idempotent requests can only be used with the same parameters they were first used with. Try using a key other than '${key}' if you meant to execute a different request.`,
          },
        },
      };
    }
    if (previous) return previous;
    const answer = run();
    if (answer.status !== REFUSED && answer.status !== NOT_FOUND) {
      this.replays.set(key, structuredClone({ ...answer, fingerprint }));
    }
    return answer;
  }

  private route(message: IncomingMessage, url: URL, raw: string): WireObject {
    for (const { method, pattern, handle } of ROUTES) {
      const match = method === message.method && pattern.exec(url.pathname);
      if (match) {
        const values = new URLSearchParams([
          ...url.searchParams,
          ...new URLSearchParams(raw),
        ]);
        const params = new Params(values);
        const id = decodeURIComponent(match[1] ?? "");
        const result = handle(this.account, params, id);
        const wire = Array.isArray(result) ? pageOf(result, params) : result;
        const expanded = Expand(this.account, wire, params.expansions());
        params.assertAllRead();
        return structuredClone(expanded);
      }
    }
    throw new StandInError(NOT_FOUND, {
      message: `Unrecognized request URL (${message.method}: ${url.pathname}).`,
    });
  }
}
