# Add living specification checked by every build

Slug: living-spec-checked-by-every-build
Model: not applicable — adding the living specification files under spec/ and registering the spec check in .kogen/project.yaml has no stateful protocol transitions
Acceptance:
- .kogen/intents/living-spec-checked-by-every-build/acceptance.feature
- features/steps/living-spec-checked-by-every-build__spec.js

Earlier Intent scenarios under `.kogen/intents/` record one change at one moment and are not run again on later Builds. Add a living specification under `spec/` and register a `spec` check in `.kogen/project.yaml` so every Build runs `sh spec/check.sh`.

Fetch branch `lab/living-spec` of this repository and apply its single commit's files under `spec/` to the working tree, uncommitted (`.kogen/project.yaml` changes only through `.kogen/intents/living-spec-checked-by-every-build/protected-changes.json`). Whether or not `lab/living-spec` is reachable, deliver a zero-dependency Go living specification under `spec/` (no third-party dependencies, no changes outside `spec/` and `.kogen/project.yaml`, and no comments, docstrings, or TODOs in code):

- `spec/README.md` mapping `kogen-loop/v1` and `loop/v1`, listing all prose and feature files, documenting `sh spec/check.sh`, and stating why `spec/check.sh` runs no Quint model: four historical models remain under `.kogen/models/`; lasting invariants are verified directly against the Go packages and CLI binary, so direct check reruns need no `quint`.
- Four prose chapters defining 20 unique IDs (`CLI-1`..`CLI-5`, `LOOP-1`..`LOOP-5`, `TOL-1`..`TOL-5`, `PRV-1`..`PRV-5`): `spec/prose/01-cli-and-protocol.md`, `spec/prose/02-goal-loop-and-context.md`, `spec/prose/03-tools-and-custody.md`, and `spec/prose/04-provider-and-budgets.md`.
- 23 executable Gherkin scenarios across four feature files covering every prose requirement ID, without hardcoded versions or model pins:
  - `spec/features/01-cli-and-protocol.feature` (6): help, `capabilities --json`, `version`, usage/flag refusals; strict task decoding (file/stdin, exact case, duplicates, unknown/trailing fields, blank `goal`, overflowing `deadline_seconds`, `requires`); gapless RFC 3339 UTC events, `turn.timing`, `model_ms`, `elapsed_ms`, summed `usage`, envelope guard, secret safety; `session.json` resume, mismatch refusals, intact transcript on failure; `loop/deadline` and `SIGINT` group cleanup.
  - `spec/features/02-goal-loop-and-context.feature` (6): nil-goal refusal, stripped `finish`/`stuck`, non-bypass, mixed batches, uncut `HandleCall`, hook errors; read non-stall, progress reset, stall 2/3/4 escalation, single inactivity recovery, met `Resume`; unhooked `list_files` overlap, write/shell barriers, aborted-stream cleanup; condensation (`CondensedHeader`), failed condensation disclosure, `loop/context_budget_exceeded`, `UsageOf`/`SumUsage`; snapshot bounds; cut-read `omitted_lines` and `recovers` across `ResumeSession`.
  - `spec/features/03-tools-and-custody.feature` (6): root-contained `read_file`, binary/empty, line ranges/notices, 4 MiB cap; `write_file` mode preservation and direct/symlink/dangling protected refusal; `replace_text` checks, ambiguity, binary refusal, CRLF/whitespace hints; `list_files` quoting/gitignore/pathspecs and RE2 `search_text`; 16384-byte `tools.Cut` and 45 s/30 s/300 s shell handles with `EndShellRound`; `ForeignKill` and `KillGroupOnExit`.
  - `spec/features/04-provider-and-budgets.feature` (5): nil-session/seam refusals, `openai-compatible`/`messages-compatible` origin-bound HTTPS keys, `managed_access` schema/expiry/401/resume; `RequestBudget` limits, check order, persist non-refund, wire `MaxOutputTokens`; `SupportsToolChoice`, `ToolChoice`/`RequireTool`, strict schemas; `ResponseBudget`, `Retry-After`, 131072-byte visible limit excluding reasoning; documentation 8 MiB `body_completeness` and ranged `offset`/`find` heading reads.
- Go runner `spec/gherkin_test.go`, `spec/spec_test.go`, and `spec/tools_provider_test.go` (`//go:build spec`) enforcing strict Gherkin syntax, README coverage, unique IDs, full requirement coverage, 1-to-1 bindings, zero unused bindings, fresh CLI build in `TestMain`, and parallel offline runs; executable `spec/check.sh` (mode 0755) running `go vet -tags spec ./spec` and `GOFLAGS=-trimpath go test -count=1 -tags spec ./spec`.

Wire the check through `.kogen/intents/living-spec-checked-by-every-build/protected-changes.json`, a nonempty JSON array of `path`, `before`, `after` entries (padded base64 of the exact current and replacement full file bytes) keeping every existing line of `.kogen/project.yaml` byte for byte and inserting only `- name: spec` and `run: 'sh spec/check.sh'` directly after `run: 'go build -o /dev/null ./...'` of `go-build`.

Acceptance verifies:
- `test -x spec/check.sh && sh spec/check.sh && test "$(go test -v -count=1 -tags spec ./spec | grep -c '^    --- PASS: TestLivingSpec/')" -eq 23`
- `test "$(ls spec/prose/*.md | wc -l)" -eq 4 && test "$(ls spec/features/*.feature | wc -l)" -eq 4 && grep -qi 'no Quint model' spec/README.md`
- `grep -A1 'name: spec' .kogen/project.yaml | grep -q "run: 'sh spec/check.sh'"`

Do not change production code, `go.mod`, `Makefile`, scripts, docs, or existing files under `features/steps`. All existing product behavior, earlier Intents, and unit and conformance tests remain unchanged and green.

## Decisions
- Add a zero-dependency Go living specification under spec/ covering kogen-loop/v1 and loop/v1 without modifying production code, go.mod, Makefile, scripts, docs, or existing step files (decision: D1, round 1) (constraint: No third-party dependencies, no comments, docstrings, or TODOs in code, and no edits outside spec/ and .kogen/project.yaml) (evidence: go.mod; .kogen/project.yaml) (source: request)
- Register the spec check in .kogen/project.yaml via .kogen/intents/living-spec-checked-by-every-build/protected-changes.json directly after go-build (decision: D2, round 1) (constraint: Preserve every existing line of .kogen/project.yaml byte for byte and insert only - name: spec and run: 'sh spec/check.sh' after run: 'go build -o /dev/null ./...') (evidence: .kogen/project.yaml) (source: request)

## Source comparison
- Addressed: zero-dependency living specification under `spec/` (`spec/README.md`, four prose chapters `spec/prose/01-cli-and-protocol.md`..`04-provider-and-budgets.md` with `CLI-1`..`CLI-5`, `LOOP-1`..`LOOP-5`, `TOL-1`..`TOL-5`, `PRV-1`..`PRV-5`, four feature files `spec/features/01-cli-and-protocol.feature`..`04-provider-and-budgets.feature` with 23 scenarios, `//go:build spec` runner `spec/gherkin_test.go`, `spec/spec_test.go`, `spec/tools_provider_test.go`, and executable `spec/check.sh`) specified in `intent.md` and checked in `acceptance.feature`.
- Addressed: `.kogen/project.yaml` registration of `- name: spec` and `run: 'sh spec/check.sh'` after `go-build` via `.kogen/intents/living-spec-checked-by-every-build/protected-changes.json` with exact `path`, `before`, `after` padded base64 bytes, and verified in `acceptance.feature`.
- Addressed: deferred controls in `controls.json` citing the 13-file, 213,518-byte `lab/living-spec` addition, omitting `correct`, and listing every scenario under `unproven` with `needs` set to `.kogen/project.yaml`.
- Addressed: unchanged production code, `go.mod`, `Makefile`, scripts, docs, existing `features/steps` files, and existing unit and conformance tests.
- Omitted, conflicting, or superseded: none.

## Tests
- Executable `spec/check.sh` runs offline and passes all 23 living-spec scenarios via `go vet -tags spec ./spec` and `GOFLAGS=-trimpath go test -count=1 -tags spec ./spec`: living-spec check scenario in `acceptance.feature` and Go test suite under `spec/` (scenario)
- Four prose chapters, four feature chapters, and `spec/README.md` explaining why no Quint model is run exist under `spec/`: living-spec layout scenario in `acceptance.feature` (scenario)
- `.kogen/project.yaml` registers the `spec` check running `sh spec/check.sh` directly after `go-build`: project check configuration scenario in `acceptance.feature` (scenario)
- Existing product behavior, unit tests, and conformance tests remain unchanged and green: configured `go-format`, `go-test`, `go-vet`, and `go-build` checks (existing)

## Feasibility
- none
