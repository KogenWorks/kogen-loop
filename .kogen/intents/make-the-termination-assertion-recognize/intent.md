# Recognize quiescent groups in the latency test

Slug: make-the-termination-assertion-recognize
Model: not applicable — the change is one test assertion with no state machine of its own
Acceptance:
- .kogen/intents/make-the-termination-assertion-recognize/acceptance.feature
- features/steps/make-the-termination-assertion-recognize__steps.js
- features/steps/make-the-termination-assertion-recognize__driver/driver_test.go.txt

The termination latency test, `TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM` in `sys/terminate_latency_test.go`, currently fails unless `syscall.Kill(-pgid, 0)` reports ESRCH right after the group leader is reaped. On a loaded machine a group whose remaining members are exiting or zombies can still answer EPERM (observed) or success for a moment, so the test fails although nothing can run in the group any more.

The ESRCH-only assertion after the leader is reaped is replaced by a check of the process-group state: the group counts as gone when kill reports ESRCH, or when every remaining member is exiting or a zombie. A member that can still run (runnable or sleeping) keeps the group active, and the test then fails. Only `sys/terminate_latency_test.go` changes; `sys.Terminate`, its 50 ms median-latency assertion and the other tests stay as they are. The strict ESRCH-only assertion is removed, not kept beside the new check.

## Decisions
- The group-state check lives in `sys/terminate_latency_test.go` as a test helper and replaces the `syscall.Kill(-pgid, 0) != syscall.ESRCH` assertion in `TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM`; no production code changes. (evidence: sys/terminate_latency_test.go; sys/sys.go) (source: request)
- The group counts as gone when kill reports ESRCH, or when every remaining member is exiting or a zombie; a member that can still run keeps the group active. This holds whatever error kill reports (EPERM or success) at that moment. (evidence: sys/terminate_latency_test.go; contract/sys_test.go) (source: request)
- Member state is read from `/proc/<pid>/stat` (state and process group fields, taken after the last closing parenthesis), as the same-purpose helper `groupGone` in `contract/sys_test.go` does; where `/proc` cannot be read only ESRCH counts as gone. This is the repository's existing approach for the same question and is not a new setting. (constraint: no new dependency, flag or exported API) (evidence: contract/sys_test.go) (assumption: the helper may be a small copy in the sys test package because the contract helper is in another package's test files) (source: request)
- Acceptance observes the unchanged-name test by running it through a Go `-overlay` that gives the sys test binary a driver; the overlay replaces `sys.Terminate` for that run only and nothing in the checkout is written. The driver makes the test process a child subreaper so members killed after their leader stay unreaped zombies of the group, which is the state in which kill keeps reporting success. EPERM itself cannot be forced portably, so success is the observable stand-in the request's scenario details allow. (evidence: contract/sys_test.go; sys/sys.go) (assumption: Linux with /proc and PR_SET_CHILD_SUBREAPER is the acceptance platform) (source: request)
- The group-state check is a test helper in sys/terminate_latency_test.go replacing the ESRCH-only assertion; no production code changes. (decision: D1, round 1) (constraint: only sys/terminate_latency_test.go changes) (evidence: sys/terminate_latency_test.go; sys/sys.go) (assumption: none) (source: request)
- The group counts as gone when kill reports ESRCH or every remaining member is exiting or a zombie; a runnable or sleeping member keeps it active, whatever error kill reports. (decision: D2, round 1) (evidence: sys/terminate_latency_test.go; contract/sys_test.go) (assumption: EPERM cannot be forced portably; acceptance uses kill success with unreaped zombies as the observable stand-in.) (source: request)
- Member state is read from /proc/<pid>/stat like groupGone in contract/sys_test.go; without /proc only ESRCH counts. (decision: D3, round 1) (constraint: no new dependency, flag or exported API) (evidence: contract/sys_test.go) (assumption: The helper is a small copy in the sys test package because the contract helper lives in another package's test files.) (source: request)
- Acceptance runs the existing test through a Go -overlay that patches Terminate for that run and adds a subreaper driver; nothing in the checkout is written. (decision: D4, round 1) (evidence: contract/sys_test.go; sys/sys.go) (assumption: Assumes Linux with /proc and PR_SET_CHILD_SUBREAPER; I ran the driver and steps on this Linux host in a scratch copy for the correct and 4 wrong variants, which is not evidence Kogen records.) (source: request)

## Source comparison
- Replace the bare ESRCH check after the reaped leader with a process-group-state check in `sys/terminate_latency_test.go`: addressed by D1 and D2; scenario "A quiescent group counts as gone".
- A group with a runnable or sleeping member stays active, and treating any non-ESRCH result as gone is rejected: addressed by D2; scenario "A group with a live member stays active".
- The comment on the group-gone helper in `contract/sys_test.go` documenting transient exiting or zombie members: used as the evidence for D2 and D3; that file is not changed.
- Retired path: the strict `err != syscall.ESRCH` assertion in `TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM` is removed; the test's median-latency assertion and the leader-reaped wait are kept.

## Tests
- A quiescent group (only exiting or zombie members, kill not reporting ESRCH) counts as gone: scenario "A quiescent group counts as gone" runs `TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM` against such a group and expects it to pass (scenario)
- A group with a live member stays active: scenario "A group with a live member stays active" runs the same test against a group with a zombie member and a sleeping member, expects it to fail, then expects it to pass for only zombie members (scenario)
- The kept behavior of `Terminate` (group ends promptly, median under 50 ms) stays covered by the same test in `go test ./sys`: `TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM` (existing)

## Feasibility
- none
