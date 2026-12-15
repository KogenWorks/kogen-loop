# Recover once from repeated GoalLoop inaction

Slug: goal-loop-bounded-recovery
Model: .kogen/intents/goal-loop-bounded-recovery/model.qnt invariants=safe seed=1 samples=100 steps=12
Acceptance:
- .kogen/intents/goal-loop-bounded-recovery/acceptance.feature
- features/steps/goal-loop-bounded-recovery__steps.js
- features/steps/goal-loop-bounded-recovery__driver/main.go

Replace the premature inactive stop in kogen-loop 9d90b20, not the independent edit-stall policy. Update the caller contract in docs/contract/loop-v1.md. This is producer work; the Kogen Build consumer must depend on its landed contract. No consumer change here. Preserve existing qualification gates and do not claim a release from these controls.

## Decisions
- Provide one bounded recovery conversation after repeated inaction with the current Intent, diff and complete unmet list. The first failing observation establishes the baseline. Two consecutive turns without tool action or tree or ordered failure change prompt then recover, with fresh user input as for Resume, not prior history. Retain the failing baseline but restart the inactive streak. No further inactivity recovery within that invocation, even after actions or edit-driven conversations. (decision: D1, round 1) (evidence: loop/goal.go; docs/contract/loop-v1.md) (source: request)
- If inaction repeats, stop with a structured non-success and unmet checks; never report success unless all required checks pass. Use GoalUnchanged with the latest ordered Unmet after another pair; empty Goal wins immediately as GoalReached. Preserve normal errors, cancellation, actual tool actions, and resume behavior. A real action breaks the streak; finish and stuck alone do not. Resume checks before requesting and starts its own invocation if red. (decision: D2, round 1) (evidence: loop/goal.go; loop/goal_test.go) (source: request)
- Keep the original global attempt, usage and timing attribution across the fresh conversation. Keep cumulative GoalResult.Turns and Conversations, the caller's context, owner, requester and hooks with one timing and usage observation per completed request across all conversations. Do not add runtime knobs or remove checks. (decision: D3, round 1) (evidence: loop/loop.go; loop/goal.go; provider/respond.go) (source: request)
- Replay the recorded text-only stop boundary: the loop checks after each recorded turn, returns the unmet list and starts exactly one recovery, without inventing a next model response. Observe the complete list in feedback and fresh input at exhaustion, propagate the requester error unchanged, and verify returned Unmet separately on finite normal stop. (decision: D4, round 1) (evidence: loop/goal_test.go; loop/terminal_reminders_test.go; loop/goal.go) (source: request)

## Source comparison
- Addressed request Problem and Acceptance: the Text-only and Read then text scenarios replay the described stop transition and the repository TestGoalProgress no-action prefix using local response shapes. Open evidence limit: goal-loop-retained-report-audit-20261215 r6 and the isolated Mac candidate are not supplied as raw recordings here. These are boundary replays, not claims of byte-for-byte Mac data or matched live Build benefit. The prior 126 checks motivate the separate finite Inaction scenario, not a turn limit.
- Superseded: the immediate unchanged outcome in loop/goal.go, TestGoalProgress no action and current caller prose, not historical Intent records. Addressed Need by the above decisions, Quint inactive-state model and separate action, resume, cancellation and accounting traces. No requested behavior omitted or conflicting. Existing Loop checks must pass; no changes to provider integration, qualification or release policy.
- Acceptance interface: Go 1.27.2 go run features/steps/goal-loop-bounded-recovery__driver/main.go SCRIPT under the configured Cucumber runner calls GoalLoop.Run(ctx,input) or Resume(ctx) returning (GoalResult,error). Requester.Request(ctx,Request) supplies (*provider.Response, sent []any, error). Script letters are text (t), handled read (r), text with final green (g), exhaustion without response (!), or initial text selecting Resume (s), cancellation during Diff (c) or edit observer fixture (e). Goal returns ordered failures or empty and nil error. JSON trace fields in order: events (BeforeRequest context, owner:input length:last user content, AfterResponse context:id:logical elapsed:input tokens, handled tool if any, check), outcome or classified error, unmet, turns, conversations, accumulated logical duration, input, cached, output and reasoning tokens. Error cases retain hook observations but return zero result. No real clock, network or credentials.

## Tests
- First repeated inactivity opens one fresh recovery with full feedback and no fabricated continuation: Text-only stop boundary and Read then text stop boundary (regression)
- Repeated inactivity after recovery stops finitely red with all checks: update TestGoalProgress no action and retain reading and edit escalation cases (regression)
- Tool actions interrupt inactivity and only green succeeds: Read breaks inactivity until green (integration)
- Attribution spans conversations without loss or duplication: Inaction after recovery and Read breaks inactivity until green attempt traces (integration)
- Resume preflight and recovery allowance: Resume checks before recovering (integration)
- Cancellation prevents recovery dispatch: Cancel during recovery (integration)
- Errors propagate and already-green resume sends nothing: TestGoalErrorsAndResumeReached, TestGoalErrorPaths and TestGoalErrorsAfterTurn (existing)
- Exit claims cannot bypass checks: TestGoalCannotQuitOrSkipRemainingCalls and TestGoalDefinitions (existing)

## Feasibility
- Module and repository searches identified Go 1.27.2 and local goal fixtures, not a retained Mac transcript. (probes 1–2: exit 0, under 1 s each)
- Generated collector and inspected baseline feedback, early unchanged and existing edit freshness. Initial Quint action grouping failed typechecking; corrected grouping typechecked and simulated with safe. (collector generation exit 0, baseline exit 0 in 43 s; initial shell exit 0 with Quint diagnostic; model and driver revisions exit 0 under 1 s each; final model exit 0 in 1.2 s)
- Feature and bounded overlays generated locally (exit 0 under 1 s each). Existing edit recovery trace accepted; losing later input tokens rejected (exit 0 in 20.1 s and exit 1 in 28.1 s).
- evidence: {"id":"trace","kind":"observer","inputs":["features/steps/goal-loop-bounded-recovery__driver/main.go"],"observers":["features/steps/goal-loop-bounded-recovery__steps.js"],"checks":[{"name":"good","command":"node features/steps/goal-loop-bounded-recovery__steps.js good","exit":0,"output":""},{"name":"bad","command":"node features/steps/goal-loop-bounded-recovery__steps.js bad","exit":1,"output":"trace mismatch\n"}]}
- Correct overlay applied in scratch; prepared cancellation control at invocation boundary and formatted decision references (exit 0, under 1 s each).
