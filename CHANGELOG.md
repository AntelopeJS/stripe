# Changelog

## v1.5.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.4.1...v1.5.0)

### 🩹 Fixes

- Report Stripe failures as what they are, and give the real webhook path ([#126](https://github.com/AntelopeJS/stripe/pull/126))
- **payment:** Charge and refund the amount, currency and refund outcome that were asked for ([#127](https://github.com/AntelopeJS/stripe/pull/127))
- **payment:** Name the missing customer or method, and refuse an on-session charge without a returnUrl ([#128](https://github.com/AntelopeJS/stripe/pull/128))
- **webhooks:** Refuse the example secret, and move to interface-payment 0.3 ([#130](https://github.com/AntelopeJS/stripe/pull/130))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#125](https://github.com/AntelopeJS/stripe/pull/125))

### ✅ Tests

- Drop four tests that guard nothing, and build with TypeScript 7 ([#129](https://github.com/AntelopeJS/stripe/pull/129))

#### ⚠️ Breaking Changes

- **webhooks:** Refuse the example secret, and move to interface-payment 0.3 ([#130](https://github.com/AntelopeJS/stripe/pull/130))

### ❤️ Contributors

- Antony Rizzitelli

## v1.4.1

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.4.0...v1.4.1)

### 🩹 Fixes

- **deps:** Update antelopejs packages ([#117](https://github.com/AntelopeJS/stripe/pull/117))
- **payment:** Delete customers under stripe 23, and run every suite in CI ([#123](https://github.com/AntelopeJS/stripe/pull/123))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.4 ([#112](https://github.com/AntelopeJS/stripe/pull/112))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.8 ([#113](https://github.com/AntelopeJS/stripe/pull/113))
- **deps:** Update dependency @antelopejs/core to ~1.26.0 ([#114](https://github.com/AntelopeJS/stripe/pull/114))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.9 ([#115](https://github.com/AntelopeJS/stripe/pull/115))
- **deps:** Update dependency @types/node to ^22.20.8 ([#116](https://github.com/AntelopeJS/stripe/pull/116))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.10 ([#118](https://github.com/AntelopeJS/stripe/pull/118))
- **deps:** Update pnpm to v10.34.10 ([#119](https://github.com/AntelopeJS/stripe/pull/119))
- **deps:** Update non-major dependencies ([#120](https://github.com/AntelopeJS/stripe/pull/120))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.13 ([#121](https://github.com/AntelopeJS/stripe/pull/121))
- **deps:** Update antelopejs packages ([#122](https://github.com/AntelopeJS/stripe/pull/122))
- **deps:** Update antelopejs packages ([#124](https://github.com/AntelopeJS/stripe/pull/124))

### ❤️ Contributors

- Antony Rizzitelli

## v1.4.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.3.0...v1.4.0)

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.23 ([#108](https://github.com/AntelopeJS/stripe/pull/108))
- **deps:** Update antelopejs packages ([#107](https://github.com/AntelopeJS/stripe/pull/107))
- **deps:** Update dependency @antelopejs/core to v1.25.5 ([#109](https://github.com/AntelopeJS/stripe/pull/109))
- **deps:** Update dependency @antelopejs/tooling-configs to ~0.11.0 ([#110](https://github.com/AntelopeJS/stripe/pull/110))
- **deps:** Raise interface-redis range to ~0.1.0 ([#111](https://github.com/AntelopeJS/stripe/pull/111))

### ❤️ Contributors

- Antony Rizzitelli

## v1.3.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.5...v1.3.0)

### 🚀 Enhancements

- **deps:** Upgrade stripe to ^23.2.0 ([#101](https://github.com/AntelopeJS/stripe/pull/101))
- **deps:** Document stripe 23 breaking changes and require Node >=20 ([#102](https://github.com/AntelopeJS/stripe/pull/102))

### 🩹 Fixes

- **deps:** Update antelopejs packages ([#100](https://github.com/AntelopeJS/stripe/pull/100))

### 📖 Documentation

- Correct GetClient instanceof note and document billing interval error ([#103](https://github.com/AntelopeJS/stripe/pull/103))
- Correct GetClient instanceof note for the CommonJS client ([#104](https://github.com/AntelopeJS/stripe/pull/104))

### 🏡 Chore

- **deps:** Update antelopejs tooling configs ([#105](https://github.com/AntelopeJS/stripe/pull/105))
- **deps:** Update dependency @antelopejs/interface-redis to v0.0.12 ([#106](https://github.com/AntelopeJS/stripe/pull/106))

#### ⚠️ Breaking Changes

- **deps:** Document stripe 23 breaking changes and require Node >=20 ([#102](https://github.com/AntelopeJS/stripe/pull/102))

### ❤️ Contributors

- Antony Rizzitelli

## v1.2.5

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.4...v1.2.5)

### 📦 Build

- Require 24h package age and bump tooling-configs to 0.10.7 ([#84](https://github.com/AntelopeJS/stripe/pull/84))
- **ci:** Bump tooling-configs to 0.10.12 and run sync ([#89](https://github.com/AntelopeJS/stripe/pull/89))
- **deps:** Bump tooling-configs to 0.10.14 and run sync ([#92](https://github.com/AntelopeJS/stripe/pull/92))
- **deps:** Bump tooling-configs to 0.10.15 and run sync ([#93](https://github.com/AntelopeJS/stripe/pull/93))
- **deps:** Bump tooling-configs to 0.10.18 and run sync ([#97](https://github.com/AntelopeJS/stripe/pull/97))

### 🏡 Chore

- **deps:** Update dependency oxlint-tsgolint to v7.0.2008 ([#82](https://github.com/AntelopeJS/stripe/pull/82))
- **deps:** Update dependency rimraf to v6.1.4 ([#83](https://github.com/AntelopeJS/stripe/pull/83))
- **deps:** Update antelopejs tooling configs ([#85](https://github.com/AntelopeJS/stripe/pull/85))
- **deps:** Update dependency @antelopejs/core to ~1.24.0 ([#86](https://github.com/AntelopeJS/stripe/pull/86))
- **deps:** Update dependency @types/node to v22.20.5 ([#87](https://github.com/AntelopeJS/stripe/pull/87))
- **deps:** Update dependency eslint-plugin-perfectionist to v5.14.0 ([#88](https://github.com/AntelopeJS/stripe/pull/88))
- **deps:** Update dependency @antelopejs/core to v1.24.9 ([#90](https://github.com/AntelopeJS/stripe/pull/90))
- **deps:** Update dependency @antelopejs/core to v1.24.12 ([#94](https://github.com/AntelopeJS/stripe/pull/94))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.16 ([#91](https://github.com/AntelopeJS/stripe/pull/91))
- **deps:** Update dependency @types/node to ^22.20.7 ([#96](https://github.com/AntelopeJS/stripe/pull/96))
- **deps:** Update dependency @antelopejs/core to ~1.25.0 ([#98](https://github.com/AntelopeJS/stripe/pull/98))
- **deps:** Update dependency @types/uuid to v11 ([#99](https://github.com/AntelopeJS/stripe/pull/99))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.19 ([#95](https://github.com/AntelopeJS/stripe/pull/95))

### ❤️ Contributors

- Antony Rizzitelli

## v1.2.4

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.3...v1.2.4)

### 🩹 Fixes

- **subscriptions:** Refuse an inherited Object member as a cancellation timing ([#79](https://github.com/AntelopeJS/stripe/pull/79))

### 📦 Build

- **ci:** Move to tooling-configs 0.8.9 and the trunk CI ([#74](https://github.com/AntelopeJS/stripe/pull/74))

### 🏡 Chore

- Adopt tooling-configs 0.10 ([#78](https://github.com/AntelopeJS/stripe/pull/78))
- **deps:** Update dependency @antelopejs/redis to v1.1.3 ([#81](https://github.com/AntelopeJS/stripe/pull/81))

### 🤖 CI

- Re-sync the AntelopeJS pack for the release app ([#76](https://github.com/AntelopeJS/stripe/pull/76))
- Stop forwarding the retired RELEASE_GITHUB_TOKEN ([#77](https://github.com/AntelopeJS/stripe/pull/77))

### ❤️ Contributors

- Antony Rizzitelli

## v1.2.3

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.2...v1.2.3)

### 📖 Documentation

- **readme:** Adopt the AntelopeJS framework README style ([#68](https://github.com/AntelopeJS/stripe/pull/68))

### 📦 Build

- **deps:** Move to tooling-configs 0.7.1 and cap @antelopejs ranges below the next minor ([#70](https://github.com/AntelopeJS/stripe/pull/70))
- Move to @antelopejs/tooling-configs 0.8 and the three-tier CI ([#71](https://github.com/AntelopeJS/stripe/pull/71))

### 🤖 CI

- Run the checks on Windows beside Linux ([#69](https://github.com/AntelopeJS/stripe/pull/69))

### ❤️ Contributors

- Antony Rizzitelli

## v1.2.2

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.1...v1.2.2)

### 🔥 Performance

- **build:** Skip the lib check in build, typecheck keeps it ([#62](https://github.com/AntelopeJS/stripe/pull/62))
- **test:** Drop the interface-stripe timeout that held the run open ([#63](https://github.com/AntelopeJS/stripe/pull/63))
- **webhooks:** Fetch independent Stripe reads concurrently ([#67](https://github.com/AntelopeJS/stripe/pull/67))

### 📦 Build

- **deps:** Bump @antelopejs/tooling-configs to 0.4.0 ([#64](https://github.com/AntelopeJS/stripe/pull/64))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.0 ([#65](https://github.com/AntelopeJS/stripe/pull/65))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.1 ([#66](https://github.com/AntelopeJS/stripe/pull/66))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v1.2.1

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.2.0...v1.2.1)

### 🩹 Fixes

- **deps:** Update qs and uuid to resolve runtime advisories ([#59](https://github.com/AntelopeJS/stripe/pull/59))

### 📦 Build

- **deps:** Bump @antelopejs packages to the 2026-11-06 releases ([#61](https://github.com/AntelopeJS/stripe/pull/61))

### 🏡 Chore

- **verify:** Remove seeded runs from the verification skill ([#57](https://github.com/AntelopeJS/stripe/pull/57))
- **ci:** Remove the weekly mutation caller ([#58](https://github.com/AntelopeJS/stripe/pull/58))

### 🤖 CI

- Call ci-node.yml@v1 ([#60](https://github.com/AntelopeJS/stripe/pull/60))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v1.2.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.1.0...v1.2.0)

### 💅 Refactors

- Clean the repo with the guardrail pack ([#34](https://github.com/AntelopeJS/stripe/pull/34))
- **types:** Justify the two event payload assertions with SAFETY reasons ([#37](https://github.com/AntelopeJS/stripe/pull/37))

### 📖 Documentation

- **readme:** Use one Discord invite ([#46](https://github.com/AntelopeJS/stripe/pull/46))
- **github:** Send questions and ideas to Discord ([#48](https://github.com/AntelopeJS/stripe/pull/48))
- **readme:** Link the package to AntelopeJS and AntelopeJS DMS ([65e97c7](https://github.com/AntelopeJS/stripe/commit/65e97c7))

### 📦 Build

- **deps:** Adopt @antelopejs/interface-payment 0.1.0 ([#35](https://github.com/AntelopeJS/stripe/pull/35))
- **deps:** Adopt @antelopejs/interface-subscriptions 0.1.0 ([#36](https://github.com/AntelopeJS/stripe/pull/36))
- **deps:** Bump @antelopejs/tooling-configs to 0.2.17 ([#39](https://github.com/AntelopeJS/stripe/pull/39))

### 🏡 Chore

- Align public documentation and repository standards ([#30](https://github.com/AntelopeJS/stripe/pull/30))
- Adopt the guardrail pack from tooling-configs 0.2.0 ([#31](https://github.com/AntelopeJS/stripe/pull/31))
- Configure Renovate with the shared preset ([#32](https://github.com/AntelopeJS/stripe/pull/32))
- Land the cleanup campaign on main ([#56](https://github.com/AntelopeJS/stripe/pull/56))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v1.1.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.0.3...v1.1.0)

### 🚀 Enhancements

- Implement the payment and subscriptions interfaces ([#23](https://github.com/AntelopeJS/stripe/pull/23))

### ❤️ Contributors

- Thomas

## v1.0.3

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.0.2...v1.0.3)

### 📖 Documentation

- **readme:** Remove social card image ([#18](https://github.com/AntelopeJS/stripe/pull/18))
- Fix the outdated CLI commands in the README ([#25](https://github.com/AntelopeJS/stripe/pull/25))
- Rewrite the README ([#27](https://github.com/AntelopeJS/stripe/pull/27))
- **agents:** Simplify repository guidance ([#28](https://github.com/AntelopeJS/stripe/pull/28))

### 🏡 Chore

- Replace Biome with oxlint, oxfmt and Knip ([#15](https://github.com/AntelopeJS/stripe/pull/15))
- Align community files with the organization defaults ([#17](https://github.com/AntelopeJS/stripe/pull/17))
- Remove .git-blame-ignore-revs ([#19](https://github.com/AntelopeJS/stripe/pull/19))

### 🤖 CI

- Standardize npm releases ([#14](https://github.com/AntelopeJS/stripe/pull/14))
- Use shared npm release workflow ([#16](https://github.com/AntelopeJS/stripe/pull/16))
- **release:** Release next from a dedicated branch and restore requireCommits ([#20](https://github.com/AntelopeJS/stripe/pull/20))
- **release:** Reference the shared release workflows through v1 ([#21](https://github.com/AntelopeJS/stripe/pull/21))
- Pin the antelope core locally instead of installing it globally ([#22](https://github.com/AntelopeJS/stripe/pull/22))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>
- Thomas

## v1.0.2

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.0.1...v1.0.2)

### 🩹 Fixes

- Support Core 1.5 interface contracts ([#13](https://github.com/AntelopeJS/stripe/pull/13))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v1.0.1

[compare changes](https://github.com/AntelopeJS/stripe/compare/v1.0.0...v1.0.1)

### 🏡 Chore

- Update dependencies ([684fa95](https://github.com/AntelopeJS/stripe/commit/684fa95))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v1.0.0

[compare changes](https://github.com/AntelopeJS/stripe/compare/v0.1.1...v1.0.0)

### 💅 Refactors

- Replace ioredis import with inferred RedisClient type ([2d05dee](https://github.com/AntelopeJS/stripe/commit/2d05dee))

### 📦 Build

- Replace rm -rf with rimraf ([#9](https://github.com/AntelopeJS/stripe/pull/9))

### 🏡 Chore

- Replicate ai agent config files (.agents/.claude) ([#10](https://github.com/AntelopeJS/stripe/pull/10))
- Remove local skills/commands and simplify CI workflows ([6c0cfb0](https://github.com/AntelopeJS/stripe/commit/6c0cfb0))
- Migrate from eslint/prettier to biome ([#11](https://github.com/AntelopeJS/stripe/pull/11))
- Migrate from local beta interfaces to published @antelopejs packages ([e3929f7](https://github.com/AntelopeJS/stripe/commit/e3929f7))

### 🤖 CI

- Remove test:coverage step from CI workflow ([780b6be](https://github.com/AntelopeJS/stripe/commit/780b6be))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Glastis ([@Glastis](http://github.com/Glastis))

## v0.1.1

[compare changes](https://github.com/AntelopeJS/stripe/compare/v0.1.0...v0.1.1)

### 🚀 Enhancements

- Changelog generation is now using changelogen ([#7](https://github.com/AntelopeJS/stripe/pull/7))

### 📖 Documentation

- Improved shields ([#5](https://github.com/AntelopeJS/stripe/pull/5))

### 📦 Build

- Update prepare command ([e47fa5a](https://github.com/AntelopeJS/stripe/commit/e47fa5a))
- Command 'build' that remove previous one before building ([#6](https://github.com/AntelopeJS/stripe/pull/6))
- Update changelog config ([27c7480](https://github.com/AntelopeJS/stripe/commit/27c7480))

### 🏡 Chore

- Update tsconfig.json paths ([5be7df4](https://github.com/AntelopeJS/stripe/commit/5be7df4))

### 🤖 CI

- Add GitHub Workflow to validate interface export ([#8](https://github.com/AntelopeJS/stripe/pull/8))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Thomas ([@Thomasims](http://github.com/Thomasims))
- Fabrice Cst <fabrice@altab.be>
- Glastis ([@Glastis](http://github.com/Glastis))

## [0.1.0](https://github.com/AntelopeJS/stripe/compare/v0.0.1...v0.1.0) (2025-05-29)

### Features

- default config ([#4](https://github.com/AntelopeJS/stripe/issues/4)) ([ba52fca](https://github.com/AntelopeJS/stripe/commit/ba52fcafd9b17070457d7498f8b99c47d865367d))

## 0.0.1 (2025-05-08)
