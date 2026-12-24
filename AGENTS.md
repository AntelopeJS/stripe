# stripe

The AntelopeJS Stripe provider, published as `@antelopejs/stripe`. `src/index.ts` is the module entry: it implements the legacy `@antelopejs/interface-stripe` API (payment watchers, optional Redis fan-out through `@antelopejs/interface-redis`) and binds `src/implementations/payment` to `@antelopejs/interface-payment` and `src/implementations/subscriptions` to `@antelopejs/interface-subscriptions`.

## Versioning

The interface packages and `@antelopejs/interface-core` are dependencies with capped `>=minimum <cap>` ranges, and the optional API and Redis interfaces are optional dependencies. `README.md` repeats those ranges in its compatibility tables, which the docs check compares with `package.json`; change both together.

## Tests

- Suites are written in `src/test` and compiled to `dist/test`. `src/test/antelope.test.ts` (`antelopeJs.test` in `package.json`) is the `ajs module test` project; it loads this module from `.`.
- `pnpm test`, and so `pnpm run checks`, builds `dist` and runs every suite against `src/test/stand-in`, a local HTTP server that answers the part of Stripe's API this module uses. It needs no key.
- The stand-in refuses any route, parameter value or parameter it does not model. When a change makes the module send something new, model it from Stripe's documentation and list the behaviour with its source in `src/test/stand-in/SOURCES.md`.
- `STRIPE_KEY=sk_test_... pnpm test:stripe` runs the same suites against real Stripe. It refuses a key that is not test-mode, and it refuses to run when `CI` is set. A test that needs its own Stripe client takes `TestClient()` from `src/test/target.ts`, which follows the same choice.
- `pnpm run checks` does not run the documentation check. CI runs it through the `docs-files` inputs in `.github/workflows/ci.yml`. To run it locally, clone `AntelopeJS/tooling-configs` at `v0.0.9` (the ref ci-node pins), run `npm ci --prefix actions/docs --omit=dev`, then run `node <clone>/actions/docs/check.mjs --files "$(printf 'README.md\ndocs')" --typescript-project docs/tsconfig.json` from this repository.

## Shipped files

`docs/` and `skills/` ship in the npm package; `dist/test` does not. `docs/` holds the provider guides that `README.md` links to. `skills/` reaches users through `antelopeJs.skills`; when checkout, payment or webhook behaviour changes, update `skills/integrating-stripe-checkout`.

<!-- antelopejs-guardrails:start -->
<!-- Managed by @antelopejs/tooling-configs. `antelopejs-sync` rewrites everything between these markers; write repository-specific guidance outside them. -->

## Guardrails

CI runs `pnpm run checks` in full on every pull request and reports what failed. The commit hook formats and lints the staged files. Locally, check only what you touched, one test file and not the suite, as the [`verify-changes`](.agents/skills/verify-changes/SKILL.md) skill says.

### Comments

Say it in code: a constraint in a type, a lint rule or a test, a public item's contract in TSDoc. Other comments are lint directives naming their rules, `@ts-expect-error <reason>`, `SAFETY: <reason>` above a type assertion, and license or tool directives. A reason states what the code does now.

### Tests

Each test names the wrong implementation it fails on, or is deleted. Drive behaviour through the public interface. An invariant over many files is a lint rule.

### Review

No tool checks these:

- A type guard checks the nested elements and values it claims.
- A no-upward import rule rejects same-tier peers; probe it with an import.
- A finding only an evasion or a patched internal can trigger goes under Attention and never blocks.

### Suppressions

`guardrails.suppressions.json` caps lint directives, `@ts-expect-error`, `SAFETY:` comments and rules a lint config turns off. Over a cap, fix the code or remove another suppression of that kind; only the operator raises a number. After removing suppressions, run `pnpm run suppressions:update` and commit the file.

### Budgets

`guardrails.budgets.json` holds performance budgets, every number a ceiling the tests read. Bring a measurement back under its budget; a pull request that raises one fails `checks` unless a commit message or the pull request body has a `Budget-Raise: <reason>` line.

<!-- antelopejs-guardrails:end -->
