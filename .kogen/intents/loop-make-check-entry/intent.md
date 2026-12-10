# Add a make check entry point

Slug: loop-make-check-entry
Model: not applicable — the change is a build file and a README sentence with no meaningful state
Acceptance:
- .kogen/intents/loop-make-check-entry/acceptance.feature
- features/steps/loop-make-check-entry__steps.js

A new `Makefile` at the repository root gives one command, `make check`, that runs the repository's four Go checks in a fixed order and stops at the first failure. README.md names it as the one command to run before a change is finished. `.kogen/project.yaml` is not touched; no check is added, no command changed, no test touched.

## Decisions
- The `Makefile` declares `.PHONY: check` and its `check` recipe has exactly four plain recipe lines, in this order and not silenced: `test -z "$(gofmt -l .)"`, `go test ./...`, `go vet ./...`, `go build -o /dev/null ./...`. The `$(gofmt -l .)` must be written `$$(gofmt -l .)` in the Makefile so make passes the shell substitution through and `make -n check` prints the command as listed. (decision: D1, round 1) (constraint: `make -n check` prints exactly the 4 commands, one per line, in order) (evidence: .kogen/project.yaml) (source: request)
- `make check` stops at the first failure: make runs no later command and itself exits non-zero (make's own status, not the failing command's code). No recipe line uses an ignore-errors prefix and the Makefile sets no keep-going or ignore-errors option. (decision: D2, round 1) (constraint: the exact non-zero value is not checked) (source: request)
- README.md gets one short paragraph at the start of its `## Test` section telling the reader to run `make check` before a change is finished. Existing README text is otherwise kept. (decision: D3, round 1) (evidence: README.md) (source: request)
- `.kogen/project.yaml` stays byte-for-byte as at the base commit, and no test file is added or edited by the Build. The acceptance pins the project.yaml bytes with a SHA-256 of the base file. (decision: D4, round 1) (constraint: do not add checks, change commands or touch tests) (evidence: .kogen/project.yaml) (source: request)
- The acceptance exercises the failing-first behavior in a scratch directory containing a copy of the Makefile and fake `gofmt` and `go` programs first on PATH that log each call and fail on demand, so no real Go check runs and the stop-at-first-failure behavior is observable at each of the four positions. (decision: D5, round 1) (assumption: the Makefile does not need any file besides itself to run, as its commands use only gofmt and go from PATH) (source: request)

## Source comparison
- Request: Makefile with `check` target declared `.PHONY` running the four listed commands in order — addressed by D1 and scenario "`make check` runs the listed checks in order".
- Request: stops at the first failure, no later command runs, make exits non-zero, exact value not checked — addressed by D2 and scenario "It stops at the first failure".
- Request: README mentions `make check` as the one command to run before a change is finished — addressed by D3 and scenario "The README names it".
- Request: `.kogen/project.yaml` unchanged, no added checks, no changed commands, no touched tests — addressed by D4 and scenario "Nothing else changes".
- Nothing is retired or replaced; the four separate `.kogen/project.yaml` check entries and their commands stay.

## Tests
- `make -n check` prints the four commands in order and `check` stays a target when a file named check exists: scenario "`make check` runs the listed checks in order" (scenario)
- A failing command stops the chain at each of the four positions with a non-zero make exit, and a clean run runs all four: scenario "It stops at the first failure" (scenario)
- README tells the reader to run `make check` before finishing a change: scenario "The README names it" (scenario)
- `.kogen/project.yaml` unchanged and the Makefile present: scenario "Nothing else changes" (scenario)

## Feasibility
- none
