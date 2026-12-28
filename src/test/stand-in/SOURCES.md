# What the stand-in is built from

The stand-in is an HTTP server that answers the part of Stripe's API this module and its tests use. A green run against it shows that the module agrees with this reading of Stripe's documentation, and nothing more. `pnpm test:stripe` runs the same suites against Stripe's test mode and checks the assumptions. Each behaviour is listed with what it rests on:

- **doc**: a page on docs.stripe.com, named by its path, read on 2026-12-24;
- **sdk**: the types or the runtime of the `stripe` package this module installs;
- **recorded**: written down in this repository as measured against Stripe's test mode, in the commit or the document the row names;
- **assumed**: nothing documents it, and only a live run checks it.

The response fields are checked against the SDK's types when the stand-in compiles.

## Requests

| Behaviour                                                                                                              | Basis                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Parameters are form-encoded, in the query for GET and DELETE and in the body for POST                                  | sdk                                                                                                                                      |
| A parameter the stand-in does not model: 400 `parameter_unknown`                                                       | doc `error-codes`, for a parameter Stripe does not know. The stand-in refuses more than Stripe does, so that no parameter goes unnoticed |
| A missing required parameter: 400 `parameter_missing`; a value that is not an integer: 400 `parameter_invalid_integer` | doc `error-codes`                                                                                                                        |
| An unknown identifier: 404 `resource_missing`, with the parameter that named it, `id` for one in the path              | doc `error-codes`; the `id` value is assumed                                                                                             |
| A POST repeated with its idempotency key gets the first answer again, a 402 included                                   | doc `api/idempotent_requests`                                                                                                            |
| The same key with other parameters: 400 `idempotency_error`                                                            | doc `api/idempotent_requests`                                                                                                            |
| A 400 or a 404 is not kept for its key                                                                                 | assumed; the page says so of a request whose parameters fail validation                                                                  |
| An idempotency key has no effect on GET and DELETE                                                                     | doc `api/idempotent_requests`                                                                                                            |
| `expand` fills in a reference or adds an includable field; any other name: 400                                         | doc `api/expanding_objects`; the wording is assumed                                                                                      |
| Lists answer newest first, 10 entries unless `limit` says otherwise, with `has_more` and `starting_after`              | doc `api/pagination`                                                                                                                     |

## Payments

| Behaviour                                                                                                 | Basis                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pm_card_visa` and `tok_visa` make a new card on each use, which charges                                  | doc `testing`; that each use makes a new one is recorded in the `payment-method-listing` test                                                |
| `pm_card_chargeDeclined` cannot be attached and is declined with `card_declined`, `generic_decline`       | doc `testing`                                                                                                                                |
| `pm_card_chargeCustomerFail` can be attached, and every charge is declined                                | doc `testing`; its decline code is recorded in the `subscription-clock` test                                                                 |
| `currency` is in lower case                                                                               | doc `api/payment_intents/create`; that upper case is refused is assumed                                                                      |
| `return_url` and `off_session` need `confirm=true`                                                        | doc `api/payment_intents/create`                                                                                                             |
| A confirmation needs a `return_url`, unless `automatic_payment_methods[allow_redirects]` is `never`       | assumed, with the wording of Stripe's refusal                                                                                                |
| `off_session=true` with `setup_future_usage`: 400                                                         | assumed                                                                                                                                      |
| A payment method of one customer cannot pay for another                                                   | doc `api/payment_intents/create`                                                                                                             |
| `setup_future_usage` with a customer attaches the payment method once the payment is confirmed            | doc `api/payment_intents/create`                                                                                                             |
| A decline answers 402 with the PaymentIntent, back at `requires_payment_method` with `last_payment_error` | recorded in `cf9607d`                                                                                                                        |
| `capture_method=manual` leaves the PaymentIntent at `requires_capture`                                    | doc `payments/place-a-hold-on-a-payment-method`                                                                                              |
| Capturing less leaves `amount` unchanged, sets `amount_received` and releases the rest                    | doc `payments/place-a-hold-on-a-payment-method` for the release; the amounts are asserted by the conformance suite, which `cf9607d` ran live |
| Capturing more: 400 `amount_too_large`                                                                    | recorded in `cf9607d`                                                                                                                        |
| Capturing or cancelling in another state: 400 `payment_intent_unexpected_state`                           | doc `error-codes`                                                                                                                            |
| A refund settles at once, and its total is on the charge as `amount_refunded`                             | recorded in `cf9607d` for the charge; that it settles at once is assumed                                                                     |
| Refunding more than is left: 400 without a code                                                           | recorded in `cf9607d`                                                                                                                        |
| Refunding a charge refunded in full: 400 `charge_already_refunded`                                        | doc `error-codes`                                                                                                                            |
| A new Checkout session is `open`, has no PaymentIntent and expires 24 hours later                         | doc `api/checkout/sessions/object`                                                                                                           |
| A Checkout session's `customer` must be an existing customer                                              | doc `api/checkout/sessions/create`; the refusal is assumed                                                                                   |

## Customers

| Behaviour                                                                     | Basis                                          |
| ----------------------------------------------------------------------------- | ---------------------------------------------- |
| A deleted customer can still be retrieved, as `{ id, object, deleted: true }` | doc `api/customers/retrieve`                   |
| Deleting a customer cancels its subscriptions                                 | doc `api/customers/delete`                     |
| Its cards are removed, and no further operation on it is possible             | doc `api/customers/delete`; the 404 is assumed |

## Subscriptions

| Behaviour                                                                                                                                   | Basis                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A product whose `id` is taken: 400 `resource_already_exists`                                                                                | doc `error-codes`                                                                               |
| `default_payment_method` must belong to the customer                                                                                        | doc `api/subscriptions/create`; the refusal is assumed                                          |
| `trial_end` and `billing_cycle_anchor` in the past: 400 without a code                                                                      | recorded in the `provider-regressions` test                                                     |
| The first period is charged at once; `error_if_incomplete` answers a decline with 402 and creates nothing                                   | doc `api/subscriptions/create`                                                                  |
| That 402 names the charge, and its PaymentIntent is `canceled`                                                                              | recorded in `docs/4.subscriptions.md`                                                           |
| A trial opens with an invoice of zero                                                                                                       | doc `billing/subscriptions/trials/free-trials`; that it is `paid` and has no payment is assumed |
| A future `billing_cycle_anchor` with `proration_behavior=none` makes no invoice before the anchor                                           | doc `billing/subscriptions/billing-cycle`                                                       |
| Periods are counted from the anchor in UTC, on the last day of a month too short for the anchor's day                                       | doc `billing/subscriptions/billing-cycle`                                                       |
| Cancelling sets `canceled_at`, `ended_at` and the reason `cancellation_requested`                                                           | doc `api/subscriptions/cancel`                                                                  |
| `cancel_at_period_end` sets `canceled_at` to the time of the request, stays `true` after the end, and leaves `ended_at` to the period's end | doc `api/subscriptions/object`                                                                  |
| Cancelling a subscription that has ended: 404 `resource_missing`                                                                            | recorded in `cf9607d`, by the recovery in `CancelSubscription`                                  |
| Updating one that has ended: 400 `invalid_canceled_subscription_fields`                                                                     | recorded in `cf9607d`, by the translation in `errors.ts`                                        |
| A renewal the card declines leaves the subscription `past_due` with an open invoice                                                         | recorded in the `subscription-clock` test                                                       |
| Invoice payments link an invoice to its PaymentIntent; a filter that matches nothing answers an empty list                                  | sdk; the empty list is assumed                                                                  |

## Test clocks

| Behaviour                                                                     | Basis                                                |
| ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| Advancing answers `advancing`, and a later read `ready`                       | doc `billing/testing/test-clocks/api-advanced-usage` |
| Advancing runs the renewals, trial ends and scheduled ends up to the new time | doc `billing/testing/test-clocks/api-advanced-usage` |
| Deleting a clock deletes its customers                                        | doc `billing/testing/test-clocks/api-advanced-usage` |

## Not modelled

- Webhook deliveries. The tests sign the stand-in's objects themselves and pass them to `VerifyWebhook`, as they do in a live run.
- The hour a renewal's invoice stays a draft before Stripe charges it, and the retries after a decline.
- 3D Secure, redirects, payment methods other than cards, disputes, and paying a Checkout session.
- Minimum amounts, rate limits, and two requests that race with one idempotency key.
