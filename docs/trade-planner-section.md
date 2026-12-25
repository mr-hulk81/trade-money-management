# Trade Money Management: Trade Planner section

## Purpose

Add a Trade Planner section to the existing Trade Money Management application. A trader enters a proposed long or short trade and sees position sizing, risk, target exits, and cumulative outcomes before placing an order. This document is an implementation handoff, not a request for a separate application.

The source idea is the supplied Pine Script indicator, `TCP | Money Management indicator | Crypto Version`. Preserve its useful inputs and chart levels, but use the corrected calculations and target rules below. The companion extension specification is [chrome-side-panel-extension.md](chrome-side-panel-extension.md).

## Integration instructions for the implementing agent

1. Inspect the Trade Money Management application's framework, routing, design system, state management, persistence, tests, and existing trade data model before editing.
2. Add the planner to the project's navigation and route conventions. Reuse its components, validation, authentication, and storage patterns where available.
3. Keep the calculator in a pure, framework-independent module that can be imported by the Chrome extension. Do not copy financial formulas into UI components.
4. If the project has no persistence mechanism, store drafts locally and label them as local. Do not introduce a new backend solely for this first version.
5. Match project naming and code organization. The suggested names in this spec are concepts, not required file paths.

## Version 1 scope

### Inputs

- Optional symbol and quote currency label, such as `BTCUSDT` and `USDT`.
- Direction: `long` or `short`.
- Account capital `C` in quote currency.
- Risk per trade `p` as a percentage of capital.
- Entry price `E`, stop price `S`, and leverage `L`.
- Zero to five enabled targets. Each has a stable ID, target price `T_i`, and **close percentage of the position remaining immediately before that target**, `a_i`.

Default to a simple linear, quote-margined position model. The currency label does not perform currency conversion. Do not imply support for inverse contracts or exchange-specific liquidation calculations.

### Results

- Risk budget in quote currency, stop distance in price units and percent, quantity in base units, notional exposure, and estimated initial margin.
- For each enabled target: actual RR, quantity closed, percentage of the original position closed, gross profit at that target, cumulative gross profit, cumulative R, and quantity remaining.
- A simple position bar or stepped visual that shows the open quantity after each target.
- An informational margin warning when the estimated loss at the stop is a large share of initial margin. This is **not** a liquidation price.

### Main screen

Use a responsive layout: editable trade setup and targets, a prominent risk/position summary, then a target results table. Recalculate as valid inputs change. Keep entered values visible when validation fails; show field-level errors and suppress misleading results. On narrow screens, stack these areas in that order. Provide clear units beside every amount: quote currency, base units, percent of remaining, or R.

## Calculation contract

All formulas below describe **gross** outcomes before fees, funding, slippage, and price gaps. Label results accordingly. Keep full precision internally and round only for display. If the project has a decimal-number convention, use it; otherwise compare floating-point test values with a documented tolerance.

Let `d = +1` for a long and `d = -1` for a short.

```text
stopDistance = abs(E - S)
riskBudget = C * p / 100
quantity = riskBudget / stopDistance
notional = quantity * E
initialMargin = notional / L
stopDistancePercent = stopDistance / E * 100
estimatedMarginLossAtStopPercent = riskBudget / initialMargin * 100
```

The last value equals `stopDistance / E * L * 100` in this simplified model. It is only an informational measure. If it is at least 80%, warn that the stop may be near or beyond the usable initial margin. Actual liquidation depends on the exchange, contract, maintenance margin, mark price, account mode, and other balances.

Process **enabled targets in their displayed price order**. Start `remainingQuantity = quantity` and `cumulativeGrossProfit = 0`. For each target:

```text
rewardPerUnit_i = d * (T_i - E)
actualRR_i = rewardPerUnit_i / stopDistance
closeQuantity_i = remainingQuantityBefore_i * a_i / 100
closePercentOfOriginal_i = closeQuantity_i / quantity * 100
grossProfit_i = closeQuantity_i * rewardPerUnit_i
remainingQuantityAfter_i = remainingQuantityBefore_i - closeQuantity_i
cumulativeGrossProfit_i = previousCumulativeGrossProfit + grossProfit_i
cumulativeR_i = cumulativeGrossProfit_i / riskBudget
```

`a_i` always means a percentage of what remains, **not** a percentage of the initial position. A target with `a_i = 100` closes all remaining quantity. Disabled targets have no effect on any calculation. Do not permit a later enabled target after a 100% close unless the user changes that earlier allocation.

### Reference example and acceptance fixture

Use this fixture in tests for the shared calculation module:

```text
C = 1,000 USDT; p = 1%; long; E = 100; S = 98; L = 1
riskBudget = 10 USDT
quantity = 5 units; notional = 500 USDT; initialMargin = 500 USDT

T1 = 105, close 40% of remaining:
  close 2 units; gross profit 10 USDT; cumulative 1R; 3 units remain
T2 = 110, close 50% of remaining:
  close 1.5 units; gross profit 15 USDT; cumulative 2.5R; 1.5 units remain
T3 = 115, close 100% of remaining:
  close 1.5 units; gross profit 22.5 USDT; cumulative 4.75R; 0 units remain
```

Also test the matching short setup, disabled targets, a 100% close followed by another target, zero stop distance, wrong-side targets, and a margin requirement greater than capital.

## Validation and state rules

- Require finite, positive capital, entry, stop, and leverage. Require `0 < p <= 100` and `1 <= L` unless an existing product rule sets a narrower range.
- Require `S < E` for long and `S > E` for short. Reject `S = E` before any division.
- Require every enabled target to be on the profitable side of entry. For a sequence of targets, require increasing prices for long or decreasing prices for short.
- Require each allocation to be `0 < a_i <= 100`. A disabled target's values may be retained for editing but must not affect results.
- If `initialMargin > C`, show an insufficient-capital warning and mark the plan infeasible under the entered capital and leverage.
- If an earlier target closes 100%, mark subsequent enabled targets invalid. Never show negative remaining quantity or an exit larger than the available quantity.
- Make empty/incomplete form states safe: show placeholders rather than `NaN`, `Infinity`, or a false zero.

## Plan data and persistence

A plan should be serializable with a schema version. Suggested fields:

```text
schemaVersion, id, name, symbol, quoteCurrency, direction,
capital, riskPercent, entryPrice, stopPrice, leverage,
targets[{ id, enabled, price, closePercentOfRemaining }],
createdAt, updatedAt
```

Derived results should be recalculated from inputs instead of being treated as authoritative saved values. Save, duplicate, delete, and reopen plans using the project's existing persistence pattern. If local-only, use a clear local-storage label and provide JSON export/import with schema validation. Do not include API credentials or exchange secrets in plans.

## Explicitly outside version 1

- Order placement, exchange account access, live price feeds, automated target detection, and backtesting.
- Exact liquidation prices, inverse contracts, portfolio margin, fees/funding calculations, and automatic synchronization with the browser extension.
- RR-goal-driven exit sizing. If added later, define goals as **cumulative R after each target** and subtract already realized profit before calculating the next required close; flag goals that cannot be met with the remaining quantity.

## Acceptance criteria

- The section appears in the Trade Money Management application's existing navigation and works on desktop and mobile layouts.
- The reference example produces the stated quantities, gross profits, and cumulative R values.
- Long and short trades use the correct price direction, and disabled targets never alter later results.
- Every displayed monetary result identifies whether it is risk, margin, notional exposure, or gross profit.
- Invalid or infeasible plans are clearly marked; calculations never display `NaN`, `Infinity`, negative remaining quantity, or more quantity closed than available.
- The shared calculation module has focused tests for the listed fixtures and can be consumed by the Chrome extension without browser or UI dependencies.
- The implementing agent documents the actual route, storage behavior, and any project-specific deviations in its handoff.
