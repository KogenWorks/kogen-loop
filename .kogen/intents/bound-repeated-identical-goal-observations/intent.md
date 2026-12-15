# Bound repeated identical goal observations

Slug: bound-repeated-identical-goal-observations
Model: .kogen/intents/bound-repeated-identical-goal-observations/model.qnt invariants=safe seed=1 samples=50 steps=10
Acceptance:
- .kogen/intents/bound-repeated-identical-goal-observations/acceptance.feature
- features/steps/bound-repeated-identical-goal-observations__observe.js
- features/steps/bound-repeated-identical-goal-observations__driver/main.go

Prevent a cycle of repeated identical observations from keeping a failing goal alive forever. Replace unconditional read activity with evidence-sensitive activity in the single goal path. Update the goal contract in docs/contract/loop-v1.md accordingly. No separate consumer policy.

Apply to Run and Resume, hooked and unhooked turns. Remember completed observations including the baseline across fresh conversations and requester context replacement. Any new observation in a read-only batch breaks inactivity; reordered known calls alone do not. Include other observational tools such as shell, not just read_file. Do not count finish or stuck as evidence. Changed tree or ordered failures break inactivity; writes and edits retain their separate existing stall semantics even with reads. Check the goal after each completed turn; empty wins immediately. On unchanged failure prompt on first inactivity, start one fresh conversation on the second consecutive inactivity with intent, diff and full feedback, reset the streak but not history or recovery use, then return GoalUnchanged with latest ordered failures on a further consecutive pair. Do not suppress tool execution, change accounting or intercept errors. (evidence: loop/goal.go; loop/loop.go; docs/contract/loop-v1.md)

Offline acceptance uses Go 1.27.2 and configured Node/Cucumber from the checkout root. The step runs `go run ./features/steps/bound-repeated-identical-goal-observations__driver MODE` with the feature word. It calls GoalLoop.Run(ctx,nil) with temporary native files, Tree reading A, Goal checking repair bytes, and Request(ctx, Request) returning (*provider.Response, sent []any, error) with Responses function_call items, distinct call_id, JSON arguments, one input token and reset sent history. Shell evidence is intercepted locally. Script exhaustion exposes excess requests, not a production bound. Compare stdout JSON positionally: error (empty on success, canceled via errors.Is, otherwise diagnostic), outcome, ordered unmet, turns, conversations, fresh request positions matching complete user feedback, request count, goal checks, hook input usage, final A, ordered hook outputs. Nil slices encode null. (evidence: go.mod; .kogen/project.yaml; loop/terminal_reminders_test.go; provider/respond.go; loop/goal.go)

## Decisions
- Cycling previously observed reads of A, B, A, B across context resets with unchanged contents, tree and unmet results recovers once and ends unsuccessful with the unmet list if repetition persists. A real repair after recovery can succeed. (source: request)
- Preserve reads of new files, new ranges, changed contents or new tool evidence as progress, even across many turns. Keep the existing no-op write, cancellation and usage guarantees. No blanket read count or time cutoff. No live model or Lab calls, no consumer changes. (source: request)
- Count repeated-only observational turns as inactivity in the single goal path. (decision: D1, round 1) (evidence: loop/goal.go; docs/contract/loop-v1.md) (source: request)
- Compare tool name, argument text and delivered result content per tree and ordered unmet list within an invocation, independently of call IDs and retained transcript. (decision: D2, round 1) (evidence: tools/conversation.go; loop/loop.go; loop/goal.go) (source: request)

## Source comparison
- Addressed request incident: Real Build 0f2a3c1b on linux-macbook, Factory lab-reproducible-phase-replay-v2, released Kogen 2f8fd88a, 15 Dec 2026 UTC. Verification pass 20 at 17:52:22 still had 14 failed scenarios. Through 18:46:02 there were another 432 responses with one unchanged tree and identical unmet results, 716 reads and 18 shell calls, zero edits. In 18:37:03–18:46:51, all 83 tool calls repeated previously seen name, argument hash and content hash, with 42 context resets. Spent 3,497,355 input tokens in this last interval. No new result. These are historical observations, not limits or a requirement to replay private jobs. D1 supersedes unconditional read activity on main 6258bd797 (evidence: loop/goal.go; loop/loop.go).
- Addressed requested offline cycle, repair and progress counterexamples in acceptance.feature via D1–D2 and both execution paths; cancellation and usage through hook records and existing coverage, no-op writes through retained tests. No conflicting or omitted requested behavior; no consumer, provider, Lab or configuration work.

## Tests
- Persistent nonadjacent repeats across resets and successful post-recovery write: add TestGoalObservationCycle through scripted GoalLoop with real temporary reads (regression)
- Novel paths, ranges, content and other tool results interrupt repetition, including mixed batches and Resume: add TestGoalObservationProgress; update TestGoalProgress and TestGoalRepeatedWritesThenInvestigationAndRepair to use distinct investigative evidence instead of identical dummy calls where needed (integration)
- No-op writes and edit recovery: TestGoalRepeatedNoOpWrites and TestGoalRepeatedWriteObservations (existing)
- Inactivity and ordered failures: TestGoalRecoveryBoundaries (existing)
- Cancellation and usage: TestHookedRoundStopsWhenCancelled and TestSumUsageOverflow (existing)
- Response accounting and cancellation across recovery: Cancellation after fresh recovery and Alternating reads across context resets (scenario)

## Feasibility
- Initial Quint check caught assignment precedence; baseline repair lacked recovery and native exhausted (probe: exit 0 overall, 12.3 s). Corrected model typechecked and simulated without violation (probe: exit 0, 1.0 s). Baseline range and cancellation records confirmed tool results and missing fresh input (probe: exit 0, 12.0 s).
- Node located locally; initial formatting glob combined unrelated drivers, corrected to single owned path (probes: exit 0, 2 and 0, 0.0 s each). Generated feature and overlay controls (probes: exit 0, 0.1 s each). Record comparison accepted ordered fixture and rejected reversed failures (probes: exit 0 and 1, 0.1 s each).
- evidence: {"id":"record","kind":"observer","inputs":["features/steps/bound-repeated-identical-goal-observations__driver/main.go"],"observers":["features/steps/bound-repeated-identical-goal-observations__observe.js"],"checks":[{"name":"good","command":"node features/steps/bound-repeated-identical-goal-observations__observe.js '[\"\",\"unchanged\",[\"first\",\"second\"],6,2,[5],6,6,0,\"a\",null]' '[\"\",\"unchanged\",[\"first\",\"second\"],6,2,[5],6,6,0,\"a\",null]'","exit":0,"output":""},{"name":"bad","command":"node features/steps/bound-repeated-identical-goal-observations__observe.js '[\"\",\"unchanged\",[\"second\",\"first\"],6,2,[5],6,6,0,\"a\",null]' '[\"\",\"unchanged\",[\"first\",\"second\"],6,2,[5],6,6,0,\"a\",null]'","exit":1,"output":"different\n"}]}
- Prepared reordered Intent and citation correction. (probes: exit 0, 0.1 s each)
