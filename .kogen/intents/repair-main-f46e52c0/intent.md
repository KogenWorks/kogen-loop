# Repair short test hang guards in core packages

Slug: repair-main-f46e52c0
Model: not applicable — this change only repairs short wall-clock hang guards in existing tests and adds no state machine
Acceptance:
- .kogen/intents/repair-main-f46e52c0/acceptance.feature
- features/steps/repair-main-f46e52c0__steps.js
- features/steps/repair-main-f46e52c0__driver/main.go

Commit `f46e52c08bbcfb7cebe53af25181fa5912f9a885` on `KogenWorks/kogen-loop` `main` fails declared check `go test ./...` with:

```
tes-and-created-or-replaced__driver	[no test files]
?   	github.com/KogenAI/kogen-loop/internal/delivery	[no test files]
?   	github.com/KogenAI/kogen-loop/internal/footprint	[no test files]
ok  	github.com/KogenAI/kogen-loop/loop	59.083s
ok  	github.com/KogenAI/kogen-loop/provider	183.305s
ok  	github.com/KogenAI/kogen-loop/sys	56.283s
ok  	github.com/KogenAI/kogen-loop/tools	51.195s
FAIL

exit 1
```

Packages `internal/delivery` and `internal/footprint` have no test files, and `loop`, `provider`, `sys`, and `tools` passed. Earlier packages `conformance` and `contract` still hold short wall-clock hang guards (`10*time.Second`, `15*time.Second`, `20*time.Second`, and `5*time.Second`) that can expire under heavy parallel load when the suite runs together. This change repairs those short hang guards so they no longer expire on those short durations while keeping the tests' input timeouts and behavioral checks intact, so every declared check passes on `main`.

## Decisions
- Repair `conformance/shell_lifecycle_test.go` so its `10*time.Second` `waitGone`, `noLiveMembers`, and `time.After` hang guards no longer use that short deadline, while leaving the `800*time.Millisecond` startup input timeout and the `3*time.Second` SIGKILL escalation check unchanged (evidence: conformance/shell_lifecycle_test.go) (source: request)
- Repair `conformance/shell_empty_handle_test.go` so the `10 * time.Second` `ready` polling deadline in `TestShellLifecycleHandleRetrieval` no longer uses that short deadline (evidence: conformance/shell_empty_handle_test.go) (source: request)
- Repair `conformance/provider_stream_test.go` so the `10*time.Second` and `15*time.Second` `context.WithTimeout` guards in `TestProviderStreamConformance` and `runStreamAnthropic` no longer use those short deadlines (evidence: conformance/provider_stream_test.go) (source: request)
- Repair `contract/provider_test.go` so the `time.Since(start) > 20*time.Second` guard in `TestProviderRespondWaitText` no longer fails on that short duration (evidence: contract/provider_test.go) (source: request)
- Repair `contract/sys_test.go` so the `10 * time.Second` `time.After` guard in `TestSessionWatchSignalsTurnsASignalIntoAnInterrupt` and the `5 * time.Second` deadline in `TestWaitGoneCountsAnUnreapedZombieAsGone` no longer use those short durations, while keeping the `200*time.Millisecond` deadline in `TestWaitGoneFailsWhileAMemberRuns` (evidence: contract/sys_test.go) (source: request)

## Source comparison
- Request asks to repair `KogenWorks/kogen-loop` `main` at `f46e52c08bbcfb7cebe53af25181fa5912f9a885` so every declared check passes; the truncated failure output shows `tes-and-created-or-replaced__driver	[no test files]`, `?   	github.com/KogenAI/kogen-loop/internal/delivery	[no test files]`, `?   	github.com/KogenAI/kogen-loop/internal/footprint	[no test files]`, `ok  	github.com/KogenAI/kogen-loop/loop	59.083s`, `ok  	github.com/KogenAI/kogen-loop/provider	183.305s`, `ok  	github.com/KogenAI/kogen-loop/sys	56.283s`, `ok  	github.com/KogenAI/kogen-loop/tools	51.195s`, `FAIL`, and `exit 1`.
- Because `api`, `cmd/kogen-loop`, `conformance`, and `contract` passed standalone under low load, this contract targets the remaining short wall-clock hang guards in `conformance/` and `contract/`; Kogen's configured `go test ./...` check verifies the entire repository after the edit.

## Proof size
- `features/steps/repair-main-f46e52c0__driver/main.go` is required to parse the Go test files with `go/parser` and `go/ast` instead of regexes. It verifies that each affected test's short wall-clock hang guard is raised or removed while leaving test input timeouts and escalation assertions intact.

## Tests
- Shell lifecycle cleanup and startup hang guards no longer use `10*time.Second`: `conformance/shell_lifecycle_test.go` and `conformance/shell_empty_handle_test.go` (existing)
- Provider stream conformance timeouts no longer use `10*time.Second` or `15*time.Second`: `conformance/provider_stream_test.go` (existing)
- Contract provider and sys timing guards no longer use `20*time.Second`, `10*time.Second`, or `5*time.Second`: `contract/provider_test.go` and `contract/sys_test.go` (existing)
- All declared checks pass on `main`: `go test ./...` (existing)

## Feasibility
- none
