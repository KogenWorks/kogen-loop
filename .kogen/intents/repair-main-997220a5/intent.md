# Repair load-sensitive test deadlines

Slug: repair-main-997220a5
Model: not applicable — only wall-clock limits in existing tests change, with no state
Acceptance:
- .kogen/intents/repair-main-997220a5/acceptance.feature
- features/steps/repair-main-997220a5__steps.js

Commit `997220a518646c3df94a20ba17d7c3f0e7c98d72` on `KogenWorks/kogen-loop` `main` fails declared checks:

- `go test ./...` (failed):
```
tes-and-created-or-replaced__driver	[no test files]
?   	github.com/KogenAI/kogen-loop/internal/delivery	[no test files]
?   	github.com/KogenAI/kogen-loop/internal/footprint	[no test files]
ok  	github.com/KogenAI/kogen-loop/loop	53.300s
ok  	github.com/KogenAI/kogen-loop/provider	168.685s
ok  	github.com/KogenAI/kogen-loop/sys	48.789s
ok  	github.com/KogenAI/kogen-loop/tools	55.000s
FAIL

exit 1
```

The outcome is that every declared check passes on `main`. Only existing tests in `conformance/` and `contract/` change. Production code and check configuration stay as they are, and no test is skipped, removed or loosened in what it asserts.

What to change:
- `conformance/library_test.go`, `TestContextEndTerminatesTheShellGroupBeforeRunReturns`: the 500 ms context deadline becomes 15 s.
- `conformance/shell_lifecycle_test.go`, `TestShellLifecycleDeadlineStartup`: the 800 ms context deadline becomes 15 s, and the `cli` case's `deadline_seconds` 2 becomes 15.
- `conformance/process_test.go`, `TestDeadlineTerminatesARunningShellGroup`: `deadline_seconds` 3 becomes 15.
- `conformance/shell_yield_snapshot_test.go`: the four 10 s waits for a shell fixture to start or finish become 1 minute. The 2 s window that watches for further writes stays.
- `contract/consumed_test.go`: the 10 s `waitFor` limit, including its failure message, and the two 20 s `time.After` guards become 1 minute.
- `conformance/harness_test.go`, `TestProcWaitAllowsProgressAndStopsSilence`: the progressing case gets a 2 s silence window and ten ticks 0.25 s apart, so the run still lasts longer than the window. The silent case stays.

## Decisions
- Repair the repository so every declared check passes on `main`. (decision: D1, round 1) (evidence: .kogen/project.yaml) (source: request)
- A real deadline that a test's shell setup must beat is 15 s, replacing 500 ms, 800 ms, 2 s and 3 s; the tests still assert that the ended deadline stops the round and its process group. (decision: D2, round 1) (evidence: conformance/library_test.go; conformance/shell_lifecycle_test.go; conformance/process_test.go) (assumption: the reported output does not name the failing test; these were picked as load-sensitive, and two of them failed in a heavily parallel run during shaping) (source: request)
- Hang guards of 10 s and 20 s around shell fixtures in the yield snapshot and consumed-contract tests become 1 minute. (decision: D3, round 1) (evidence: conformance/shell_yield_snapshot_test.go; contract/consumed_test.go) (source: request)
- The progressing-output case uses a 2 s silence window and a run longer than that window. (decision: D4, round 1) (evidence: conformance/harness_test.go) (source: request)
- Acceptance simulates a slow host by delaying shell commands in a temporary copy of the checkout, or the sleep command through PATH, and runs the existing named tests. (decision: D5, round 1) (evidence: sys/sys.go; conformance/harness_test.go) (source: request)

## Source comparison
- addressed: commit `997220a518646c3df94a20ba17d7c3f0e7c98d72`, repository `KogenWorks/kogen-loop`, branch `main`, check `go test ./...` and its failed output are quoted above.
- addressed: "every declared check passes on `main`" is D1; the declared checks in `.kogen/project.yaml` are unchanged.
- omitted: the output is cut off before the failing package; `loop`, `provider`, `sys` and `tools` are reported passing in it, so they are not changed.

## Tests
- A shell that starts late does not outrun a deadline test: the deadline tests in `conformance` (existing)
- A shell that starts late does not outrun a start wait: `TestShellLifecycleYieldSnapshot`, `TestSysRunContextCancel` and `TestSysCapturedPartialAndFinished` (existing)
- Slow ticks do not count as silence: `TestProcWaitAllowsProgressAndStopsSilence` (existing)

## Proof size
The affected tests pass on an unloaded host both before and after the change, so only a simulated slow host can tell the two apart. The step file does that and needs no separate driver program.

## Feasibility
- none
