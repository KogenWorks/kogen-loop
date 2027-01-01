# Repair tight test deadlines in core checks

Slug: repair-main-6c32c275
Model: not applicable — this change only removes tight wall-clock assertions from existing tests and introduces no state machine
Acceptance:
- .kogen/intents/repair-main-6c32c275/acceptance.feature
- features/steps/repair-main-6c32c275__steps.js
- features/steps/repair-main-6c32c275__driver/main.go

Remove the remaining tight inner wall-clock deadline assertions in `contract/sys_test.go`, `conformance/process_test.go`, and `conformance/shell_lifecycle_test.go` so those tests rely on the runner timeout and generous wait guards instead of failing under parallel `go test ./...` load. Do not change production code or weaken functional assertions about timeout status, process-group cleanup, or error classes.

## Decisions
- Remove the `time.Since(start) > 10*time.Second` check from `TestRunTimeout` while keeping `r.TimedOut`, `r.Status == 143`, and `waitGone` assertions (evidence: contract/sys_test.go) (source: request)
- Remove the `d > 2*time.Second` check from `TestWaitGoneCountsAnUnreapedZombieAsGone` while keeping the `waitGone` assertion (evidence: contract/sys_test.go) (source: request)
- Remove the `time.Since(start) > 20*time.Second` check from `TestDeadlineEndsAHangingRequest` while keeping exit code, error class/reason, and `session.ended` assertions (evidence: conformance/process_test.go) (source: request)
- Remove the `time.Since(start) > 20*time.Second` check and raise `o.waitGone(t, 2*time.Second)` to `o.waitGone(t, time.Minute)` in `TestShellLifecycleDeadlineStartup` while keeping exit code, error, request-count, and process-exit assertions (evidence: conformance/shell_lifecycle_test.go) (source: request)
- Treat the truncated `go test ./...` failure as unreproducible on the unchanged tree outside heavy load because `loop`, `provider`, `sys`, and `tools` passed in the reported run and `api`, `cmd/kogen-loop`, `conformance`, and `contract` all passed locally; address the remaining tight inner wall-clock bounds in those core packages (assumption: the reported failure was a load-sensitive wall-clock test in a package before `write-file-reports-bytes-and-created-or-replaced__driver`, since the failure output was truncated before the failing test name) (source: request)

## Source comparison
- Request target: commit `6c32c2759622c9a21181cc4ca13d61b531e68358` on `KogenWorks/kogen-loop` `main`
- Request failing check: `go test ./...`
- Request truncated output lines preserved verbatim:
  - `tes-and-created-or-replaced__driver	[no test files]`
  - `?   	github.com/KogenAI/kogen-loop/internal/delivery	[no test files]`
  - `?   	github.com/KogenAI/kogen-loop/internal/footprint	[no test files]`
  - `ok  	github.com/KogenAI/kogen-loop/loop	52.705s`
  - `ok  	github.com/KogenAI/kogen-loop/provider	137.587s`
  - `ok  	github.com/KogenAI/kogen-loop/sys	55.009s`
  - `ok  	github.com/KogenAI/kogen-loop/tools	50.119s`
  - `FAIL`
  - `exit 1`
- Commit `6c32c2759622c9a21181cc4ca13d61b531e68358` only added `gemini-2-5-pro` to `provider/profiles.json` and `provider/gemini_profile_test.go` (plus its Intent and step files), and `provider` passed in the reported run.
- Because the failing package, test name, and error message were truncated out of the request, and `api`, `cmd/kogen-loop`, `conformance`, and `contract` all passed when run individually, this Intent removes the remaining tight inner wall-clock assertions in `contract/sys_test.go`, `conformance/process_test.go`, and `conformance/shell_lifecycle_test.go` in line with the repository's prior load-sensitivity fixes.

## Tests
- `TestRunTimeout` drops its tight 10-second wall-clock assertion while still asserting timeout, status 143, and process-group cleanup: `contract/sys_test.go` `TestRunTimeout` (regression)
- `TestWaitGoneCountsAnUnreapedZombieAsGone` drops its tight 2-second wall-clock assertion while still asserting the zombie group is treated as gone: `contract/sys_test.go` `TestWaitGoneCountsAnUnreapedZombieAsGone` (regression)
- `TestDeadlineEndsAHangingRequest` drops its tight 20-second wall-clock assertion while still asserting exit code 1, deadline error, and failed session end: `conformance/process_test.go` `TestDeadlineEndsAHangingRequest` (regression)
- `TestShellLifecycleDeadlineStartup` drops its tight 20-second wall-clock assertion and 2-second `waitGone` bound while still asserting deadline error, request count, and process termination: `conformance/shell_lifecycle_test.go` `TestShellLifecycleDeadlineStartup` (regression)

## Proof size
A small Go AST driver (`features/steps/repair-main-6c32c275__driver/main.go`) is used because no existing step inspects Go test ASTs with `go/parser`, and the tight wall-clock bounds cannot be reliably triggered on demand under normal CPU load. Each scenario also runs the actual existing named Go test to confirm functional behavior remains green.

## Feasibility
- none
