# Report every failing check in one make check run

Slug: kogen-loop-check-all-failures
Model: not applicable — the change is a stateless runner script and Makefile wiring with no meaningful state
Acceptance:
- .kogen/intents/kogen-loop-check-all-failures/acceptance.feature
- features/steps/kogen-loop-check-all-failures__steps.js

`make check` today runs its four commands as separate lines of one recipe, so it stops at the first failing command and hides every later failure. After this change `make check` runs every command it runs today, in the same order, keeps going after a failure, prints the full output of each failed command under a `== FAIL <command>` line, then prints one summary block and exits non-zero when any command failed. The runner is a script under `scripts/` called from the Makefile; no new dependency. The recipe lines of the Makefile are replaced by the call to the runner.

Interface (what the build and the acceptance agree on):
- The runner is a POSIX `sh` script under `scripts/`. It takes the path of a command-list file as its only argument. The list file holds one command per line; empty lines are skipped. Each line is run with `sh -c`, in the directory the script is started from, with stdin closed and stdout and stderr captured together.
- The command list is kept in exactly one file under `scripts/` (the Build chooses its name), separate from the script. Its lines, in order, are exactly: `test -z "$(gofmt -l .)"`, `go test ./...`, `go vet ./...`, `go build -o /dev/null ./...`. No other file under `scripts/` contains the lines `go test ./...` and `go vet ./...` (the acceptance finds the list by those two lines).
- The Makefile `check` target runs the runner on that list file and nothing else, so the exit status of `make check` is the script's. The Makefile and the scripts directory must work when copied together into another directory (paths relative to the directory make runs in).
- Output on stdout, in this order: for each failed command, in list order, a line `== FAIL <command>` followed by that command's complete combined output; then the line `check summary:`; then one line per command in list order, `PASS <command>` or `FAIL <command>`, with `<command>` the exact line text from the list. Output of a passing command is not printed. The script exits 0 when every command passed and non-zero when any failed.

## Decisions
- The runner script and the command-list file are named by the Build: one sh script under `scripts/` and one separate list file under `scripts/` passed to the runner as its argument; the acceptance names neither file, finds the list by its lines `go test ./...` and `go vet ./...`, and drives `make check` in a temporary copy of the Makefile and the scripts directory; passing commands' output is not printed, only failed output. (constraint: exactly one file under scripts/ holds the lines go test ./... and go vet ./...) (constraint: the Makefile and the scripts directory work when copied together into another directory) (evidence: Makefile; .kogen/project.yaml; README.md) (assumption: the owner wants only failed output printed, since the request names output only for failed commands) (source: request)
- Runner is scripts/check.sh (POSIX sh) taking a command-list file as its only argument; make check runs it on scripts/check-commands.txt; output on stdout is failed-command blocks under '== FAIL <command>', then 'check summary:' and PASS/FAIL lines. (decision: D1, round 1) (constraint: Makefile check target only calls the script) (constraint: list order equals today's recipe order) (constraint: exit non-zero iff any command failed) (evidence: Makefile; .kogen/project.yaml; README.md) (assumption: Passing commands' output is not printed; this is an assumption beyond the request. Observed only in a scratch copy outside the checkout: the script gave the expected output and exit 2 through make.) (source: request)
- The runner script and the command-list file are named by the Build: one sh script under scripts/ and one separate list file under scripts/ passed to the runner as its argument; acceptance names neither file, finds the list by its lines `go test ./...` and `go vet ./...`, and drives `make check` in a temporary copy of the Makefile and scripts directory; passing commands' output is not printed. (decision: D2, round 1) (constraint: exactly one file under scripts/ holds the lines go test ./... and go vet ./...) (constraint: the Makefile and the scripts directory work when copied together into another directory) (evidence: Makefile; .kogen/project.yaml; README.md) (assumption: The owner wants only failed output printed, since the request names output only for failed commands.) (source: request)

## Source comparison
- Request Build 1 (runs every command in the same order, keeps going): addressed by the list file and runner; the order is asserted in scenario "All pass".
- Request Build 2 (summary block, `== FAIL <command>` with full output above): addressed by the output contract above; asserted in "Two failures shown together" and "Later commands still run".
- Request Build 3 (exit status): asserted in all three scenarios.
- Request Build 4 (script under `scripts/`, no new dependency): addressed by D1 and the interface (POSIX sh only).
- Request Acceptance 1 (all pass on the changed tree): the Makefile is exercised unchanged in a temporary copy with an all-passing list, and the real list is asserted equal to the four existing commands; the repository's own `make check` is not re-run inside acceptance, it is run by the configured checks and the README rule.
- Request Check notes: the acceptance uses the runner in a temporary directory and does not need the repository tests to fail; `.kogen/project.yaml` is unchanged.
- The existing Makefile recipe (four separate lines) is replaced, not kept as a fallback.

## Tests
- make check keeps going and exits zero with every command listed PASS when all pass, and runs the four existing commands in order: scenario "All pass" (scenario)
- Two failing commands are both listed FAIL, each with its output above the summary, and the exit status is non-zero: scenario "Two failures shown together" (scenario)
- Commands after a failing first command still get a PASS or FAIL line: scenario "Later commands still run" (scenario)
- The checks in .kogen/project.yaml keep passing unchanged: go-format, go-test, go-vet and go-build (existing)

## Feasibility
- none
