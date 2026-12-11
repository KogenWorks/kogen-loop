# Add goal loop that verifies every model turn

Slug: goal-loop-turn-verification
Model: not applicable — the goal loop is a small sequential driver over the existing round engine; its rules are covered by scripted executable scenarios rather than a state model.
Acceptance:
- .kogen/intents/goal-loop-turn-verification/acceptance.feature
- features/steps/goal-loop-turn-verification__steps.js
- features/steps/goal-loop-turn-verification__driver/main.go

Add the shared goal loop to package `loop` (library only; no CLI, task field, flag or setting). A goal is a callback returning the list of unmet items; an empty list means reached. After every model turn, with or without tool calls, the loop runs the goal; a non-empty list goes back to the model as a user message and the loop continues. The model never decides completion: there is no finish tool in a goal loop. Text-only turns never count toward a stop.

No comments, docstrings, fallbacks or config knobs in the code. Add no new file other than `loop/goal.go` (and its unit test `loop/goal_test.go`) and a short section in `docs/contract/loop-v1.md` describing the interface below; the docs and README must not use the words `no-progress` or `round-limit` (conformance/drop_bounds_test.go refuses them).

## Interface (package `loop`, file `loop/goal.go`)

- `type Goal func(ctx context.Context) ([]string, error)`.
- `const StuckTool = "stuck"`; `func StuckDefinition() map[string]any` is a function tool named `stuck` with required string `reason` and required string array `affected` (files or scenarios), no extra properties; its description says: one sentence saying why, plus the affected files or scenarios, and that it is not a way to say the work is done.
- `type Stuck struct { Reason string; Affected []string }` (JSON `reason`, `affected`).
- `type GoalOutcome string` with constants `GoalReached` ("reached"), `GoalStuck` ("stuck"), `GoalUnchanged` ("unchanged").
- `type GoalResult struct { Outcome GoalOutcome; Unmet []string; Stuck *Stuck; Input []any; Turns int; Conversations int }`: `Unmet` is the unmet list of the last goal check (nil when reached), `Stuck` is set only for `GoalStuck`, `Turns` counts model requests sent, `Conversations` counts conversations opened (the first one included).
- `type GoalLoop struct { Round Round; Requester Requester; Hooks Hooks; Goal Goal; Tree func(ctx context.Context) (string, error); Diff func(ctx context.Context) (string, error); Intent string; Stronger *provider.Role }`. `Tree` returns a fingerprint of the working tree, `Diff` the diff so far, `Stronger` the next stronger role (nil: none). The loop sets `Round.Terminal` to `["stuck"]` and appends `StuckDefinition()` to the round's definitions.
- `func (g *GoalLoop) Run(ctx context.Context, input []any) (GoalResult, error)` opens a conversation with `input`. `func (g *GoalLoop) Resume(ctx context.Context) (GoalResult, error)` runs the goal first: an empty list returns `GoalReached` with zero turns and no request; otherwise it opens a fresh conversation (below), taking the current tree as the baseline. Errors from the goal, tree, diff, requester, hooks or context are returned unchanged and are not outcomes.

## Behavior

- Goal checks. The goal runs once after each model turn: before the next request when the turn had tool calls (after their results are appended), and when the turn ended without a tool call. It does not run before the first request. When the list is empty the loop returns `GoalReached` without another request. Otherwise the feedback is one user message appended to the conversation, exactly `Goal not reached. Unmet items:` followed by one `\n- <item>` per unmet item, in goal order, all items (`Next open item` line below is added after them).
- Stuck. A call to `stuck` ends the loop at once, whatever the goal says, with `GoalStuck`, `Stuck` carrying the call's `reason` and `affected`, `Unmet` the list of the last goal check, and no error.
- Unchanged detection. After each goal check that returned a non-empty list, the loop compares (tree fingerprint, unmet list) with the previous check of the loop (the first check of a Run has none, so it only sets the baseline). Only a turn that made tool calls counts: if it left both unchanged the unchanged count rises by one, if either changed the count resets to zero. A text-only turn never changes the count and never causes any escalation. The count selects the next step: 1 — the feedback message gets a final line `Next open item: <first unmet item>` (and keeps it while the count stays at 1 or more); 2 — a fresh conversation on the same role; 3 — a fresh conversation on `Stronger` when it is set and no stronger conversation was used yet in this loop; otherwise, and at 4 — stop with `GoalUnchanged` and the last unmet list. The ladder has no other bound: a loop whose turns keep changing the tree or the unmet list, or keep ending in text only, runs until the goal is empty, the model calls `stuck`, an error occurs or the caller's context ends.
- Fresh conversation. Its input is exactly one user message: `<Intent>\n\nDiff so far:\n<Diff()>\n\nGoal not reached. Unmet items:` followed by the `\n- <item>` lines. It never contains the previous conversation's transcript. `Resume` opens the same fresh conversation; a `GoalLoop` value keeps no transcript between `Run` and `Resume`.

## Decisions
- The goal loop is a library type in package `loop` driving the existing `Run` engine, not a CLI or task option (evidence: loop/loop.go; README.md) (source: request)
- A text-only turn triggers the goal check and the full unmet list goes back to the model; a text-only turn never counts toward a stop (evidence: loop/loop.go) (source: request)
- The loop stops green only when the goal returns an empty unmet list; the model never decides completion, so there is no finish tool in a goal loop (source: request)
- Explicit `stuck` exit ends the loop with a structured outcome carrying reason and affected files/scenarios, and does not fail the loop with an error (assumption: the argument names `reason` and `affected` are this Intent's choice; the request names only the one-sentence reason and the affected files/scenarios) (source: request)
- Unchanged ladder: names next open item, then a fresh conversation, then one fresh conversation on the next stronger effort, then stop; only tool-call turns count and a changed tree or unmet list resets the count (decision: D5, round 1) (evidence: provider/provider.go) (assumption: the caller supplies the tree fingerprint and the next stronger role because efforts are provider-specific and any effort is sent unchanged; the first check of a Run only sets the baseline) (source: request)
- Resume starts a fresh conversation with intent, diff so far and unmet list and never replays the old transcript; there is no hard limit on turns, time or tries, only the stop conditions above (evidence: loop/session.go; conformance/drop_bounds_test.go) (source: request)
- Names chosen by the Shaper for the new code, not stated by the request or any tracked file: `GoalLoop` with fields `Round`, `Requester`, `Hooks`, `Goal`, `Tree`, `Diff`, `Intent`, `Stronger` and methods `Run` and `Resume`; `GoalResult`, `GoalOutcome` and its constants `GoalReached`, `GoalStuck`, `GoalUnchanged`; `Stuck`, `StuckTool`, `StuckDefinition` and the `reason` and `affected` arguments. The acceptance driver calls them, and the scenarios assert only observable behavior (assumption: the caller confirms these public names; the request fixes only the goal callback, the `stuck` tool and the behavior) (source: request)
- The goal loop is a library type in package loop driving the existing Run engine, not a CLI or task option (decision: D1, round 1) (evidence: loop/loop.go; README.md) (assumption: none) (source: request)
- A text-only turn triggers the goal check and the full unmet list goes back to the model; a text-only turn never counts toward a stop (decision: D2, round 1) (evidence: loop/loop.go) (assumption: none) (source: request)
- The loop stops green only when the goal returns an empty unmet list; the model never decides completion, so there is no finish tool in a goal loop (decision: D3, round 1) (assumption: none) (source: request)
- Explicit stuck exit ends the loop with a structured outcome carrying reason and affected files/scenarios, and does not fail the loop with an error (decision: D4, round 1) (assumption: the argument names reason and affected are this Intent's choice; the request names only the one-sentence reason and the affected files/scenarios) (source: request)
- Resume starts a fresh conversation with intent, diff so far and unmet list and never replays the old transcript; no hard limit on turns, time or tries, only the stop conditions (decision: D6, round 1) (evidence: loop/session.go; conformance/drop_bounds_test.go) (assumption: none) (source: request)
- Names chosen by the Shaper for the new code (GoalLoop and its fields, Run, Resume, GoalResult, GoalOutcome constants, Stuck, StuckTool, StuckDefinition, reason and affected arguments); scenarios assert only observable behavior (decision: D7, round 1) (assumption: the caller confirms these public names; the request fixes only the goal callback, the stuck tool and the behavior) (source: request)

## Source comparison
- Addressed: the request cites the owner order `factory-orders-current` (Fill the queue steps 3 and 5) and `reviewer-orders-20261211-build-and-intent` (section 0) because Terra 6.1 medium landed 0 of 7 builds on `v0.1.0-dev.3573dd7e`: ending a turn with text and no tool call stopped the loop as `no_progress` without re-running the goal. Those documents and the branch `goal-loop` commit `578c35cf` were not available in this checkout, so the contract here is the request's own text; the failure they describe is scenario 1.
- Addressed: Build 1 (goal callback, check after every turn, full unmet list returned, model never decides) is scenarios 1 and 2 and the interface above.
- Addressed: Build 2 (text-only turns never count; stuck exit; unchanged ladder with fresh conversation and next stronger effort) is scenarios 3 to 6.
- Addressed: Build 3 (resume with fresh conversation, diff and unmet list, no transcript replay) is scenario 7.
- Addressed: acceptance 1 to 4 map to scenarios 1, 2, 3 and 7 respectively.
- Out of scope and untouched: `.kogen/project.yaml` (protected). The Lab record `goal-loop-replay-20261211` is a release-landing requirement for any Kogen release containing this change, not an edit in this repository.
- Existing behavior kept: `loop.Run`, `Session`, the `finish` terminal and the `no_call` ending are unchanged; the old round limit and no-progress stops stay removed.

## Tests
- A text-only turn runs the goal and receives the full unmet list: acceptance scenario 1 (scenario)
- Stop green only on an empty list, goal after tool-call turns: acceptance scenario 2 (scenario)
- Stuck returns a structured outcome without error: acceptance scenario 3 (scenario)
- Unchanged ladder and stronger effort: acceptance scenario 4; reset on change: scenario 5; text-only turns never count: scenario 6 (scenario)
- Resume uses a fresh conversation without the transcript: acceptance scenario 7 (scenario)
- Goal and tree errors are returned unchanged, and a goal already met makes Resume send no request: add focused tests in loop/goal_test.go (unit)
- Existing loop and conformance behavior stays: configured go-test, go-vet, go-build and go-format checks (existing)

## Feasibility
- none
