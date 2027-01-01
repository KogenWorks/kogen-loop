# Widen tight timing guards in kogen-loop tests

Slug: kogen-loop-tight-test-time-limits
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

### Widen tight timing guards in kogen-loop tests

Slug: kogen-loop-tight-test-time-limits

### Problem
Parallel tests in `kogen-loop` assert tight wall-clock upper bounds around real subprocesses and HTTP servers:
- `sys/sys_test.go:64` (`> 6s` proving `sleep 30` stopped at 200ms timeout)
- `provider/response_budget_test.go:174` (`> 4s` vs `2s` budget proving 10s stream stopped)
- `provider/response_budget_test.go:223` (`> 3s` vs `1s` budget proving infinite heartbeat stream stopped)
- `tools/shell_yield_test.go:228,261,286` (`> 7s` / `> 7s` / `> 10s` vs `2s` proving cancel/deadline stopped `sleep 600`)

### Need
Raise these upper bounds so a loaded host cannot fail them, while keeping every behaviour check that proves the work was actually stopped:
- `sys/sys_test.go:64`: stay clearly below `30s` (highest safe: `20s`).
- `provider/response_budget_test.go:174`: stay clearly below `10s` (highest safe: `8s`).
- `provider/response_budget_test.go:223`: raise to a generous finite bound (`30s`-`60s`) so an infinite stream still fails.
- `tools/shell_yield_test.go:228,261,286`: raise well above `2s` and clearly below `600s`.

### Acceptance
1. None of the listed tests fail under parallel CPU load.
2. Each upper bound still proves the underlying long-running command or stream was stopped.
3. All existing behaviour assertions remain intact and `go test ./...` passes.
