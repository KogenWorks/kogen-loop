# Bound repeated ineffective goal writes

Slug: bound-repeated-no-op-goal-writes
Model: .kogen/intents/bound-repeated-no-op-goal-writes/model.qnt invariants=bounded seed=42 samples=1000 steps=20
Acceptance:
- .kogen/intents/bound-repeated-no-op-goal-writes/acceptance.feature
- features/steps/bound-repeated-no-op-goal-writes__trace.js
- features/steps/bound-repeated-no-op-goal-writes__driver/main.go

Bound repeated identical ineffective write cycles in Kogen Loop. Replace indefinite continuation on repeated no-op writes with existing stalled-edit recovery. Keep the public entry point and CLI resume expectations unchanged. Run the Go suite (`go test ./...`).

## Decisions
- Count each repeat of identical write_file arguments on the same tree and same ordered unmet checks as one stalled edit per writing turn, not the initial attempt. Ignore call IDs and do not let report_blocker or finish mask repeats within or between turns. Use the existing second-stall fresh conversation, optional third-stall stronger role once and fourth-stall GoalUnchanged with the complete latest ordered unmet list and nil error. (evidence: loop/goal.go; docs/contract/loop-v1.md) (assumption: apply the existing edit recovery boundaries to repeated ineffective writes) (source: request)
- Keep existing recovery: progress to a new best unmet count resets stalls, actual edits retain their existing accounting, and genuine reading and investigation do not count as stalled edits. Preserve inactivity recovery and error propagation. A change of tree or ordered failures breaks identical-state comparison; investigation alone neither earns progress nor spends an edit. (evidence: docs/contract/loop-v1.md; loop/goal_test.go) (source: request)
- The model cannot declare success or quit. Check the goal after each turn; an effective fix yielding empty unmet wins immediately with GoalReached, even at the stall boundary. No release bypass, arbitrary wall timeout or caller-side loop. (evidence: loop/goal.go; loop/goal_test.go) (source: request)

## Source comparison
- Addressed: the 15 Dec EU2 release run 20261215T114819Z stalled in only-kogen-build acceptance on three offline is-even builds. At 12:31 UTC, 1145, 1539 and 983 goal_pass events, one tree and one unmet list each over the last 100 passes, including “failed: Even numbers (line 3)”. At 04e94203 loop/goal.go AfterCall counts a no-op as action without an edit. The first three scenarios reproduce the last 55 cycles' identical argument patterns (report_blocker, write_file and finish or write_file and finish) up to the required earlier stop, not the historical run lengths.
- Addressed: final scenario covers investigation, exit attempts and verified repair; Decisions and Tests preserve existing recovery and Go checks. No conflicting, omitted or superseded request requirements; only the endless no-op behavior is superseded. No release or CLI changes.

## Tests
- Repeated writes with fixed tree and ordered unmet list recover then stop unsuccessfully with exact failures, including mixed blocker turns: add offline TestGoalRepeatedNoOpWrites (regression)
- Reads and investigation leave room for subsequent effective repair even after recovery: extend TestGoalProgress (unit)
- Fresh conversation, optional escalation and stop boundaries for repeated attempts, with new best resetting stalls and changed observations not mistaken for duplicates: extend TestGoalRecoveryBoundaries (unit)
- Existing inactivity and real edit recovery: TestGoalRecoveryBoundaries and TestGoalProgress (existing)
- Model cannot declare success or quit: TestGoalCannotQuitOrSkipRemainingCalls, TestGoalDefinitions and TestGoalProgress (existing)
- Real local write_file and read_file effects through GoalLoop.Run: acceptance.feature (integration)

## Feasibility
- Go 1.27.2 and Node available (exit 0, 0s); gofmt driver capture succeeded (exit 0, 0s). Offline driver observed ["reached",null,7,1,"","srrrrrw",7] (exit 0, 15.7s). Initial Quint name and precedence errors corrected; final typecheck passed (exit 0, 0.6s). Scratch control generation succeeded (exit 0, 0.1s); split-turn fixture reached unchanged with recovery on request nine (exit 0, 15.2s).
- The configured Node/Cucumber steps run `go run ./features/steps/bound-repeated-no-op-goal-writes__driver` with one space-separated script from the feature. GoalLoop.Run(context.Background(), nil) returns (GoalResult,error); Requester.Request supplies provider.Response Items of type function_call with name, call_id and JSON arguments and returns request input unchanged. The local even file supplies Tree and Diff; Goal returns ordered failures or nil on repair. Output is the JSON trace defined in the feature; errors including script exhaustion instead produce diagnostic text and cannot pass. Observer checks accepted the observed read/repair trace and rejected false recovery (exit 0, 15.3s; exit 1, 15.2s).
- evidence: {"id":"trace","kind":"observer","inputs":["loop/goal.go"],"observers":["features/steps/bound-repeated-no-op-goal-writes__trace.js","features/steps/bound-repeated-no-op-goal-writes__driver/main.go"],"checks":[{"name":"good","command":"node features/steps/bound-repeated-no-op-goal-writes__trace.js '[\"reached\",null,7,1,\"\",\"srrrrrw\",7]'","exit":0,"output":""},{"name":"bad","command":"node features/steps/bound-repeated-no-op-goal-writes__trace.js '[\"reached\",null,7,2,\"4\",\"srrrrrw\",7]'","exit":1,"output":"trace mismatch\n"}]}
