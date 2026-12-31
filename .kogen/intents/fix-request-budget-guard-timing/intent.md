# Stabilize TestRequestBudgetGuard timing test

Slug: fix-request-budget-guard-timing
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

### Stabilize TestRequestBudgetGuard timing test

Slug: fix-request-budget-guard-timing

### Problem
In kogen-loop at commit 7bc9287da3e3, TestRequestBudgetGuard in conformance/request_budget_test.go:246-267 flakes under CPU load with:
`guard cancelled during active progress (step 1): no emit or provider request within window`.

The test calls `t.Parallel()` with an 80ms silence window and sleeps 35ms between `touch()` calls. When scheduler jitter during `go test ./...` delays the goroutine past 80ms, `time.AfterFunc` cancels the context before `touch()` runs on step 1.

### Need
Give TestRequestBudgetGuard enough headroom between its active-progress touch interval and its silence window (or stop running it with `t.Parallel()`) so normal CPU load does not cause false cancellations, while still verifying that silence after active progress cancels the context with the expected cause.

### Acceptance
1. TestRequestBudgetGuard passes reliably under parallel `go test ./...` load, including repeated runs with `-count`.
2. The test still fails if silence cancellation breaks or reports the wrong cause.
3. No production budget-guard behavior is weakened.
