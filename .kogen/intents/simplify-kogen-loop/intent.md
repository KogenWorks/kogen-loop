# Remove the unused strList helper

Slug: simplify-kogen-loop
Model: not applicable — deleting an uncalled function changes no state transitions.
Acceptance:
- .kogen/intents/simplify-kogen-loop/acceptance.feature
- features/steps/simplify-kogen-loop__defs.js

Remove func strList() from tools/defs.go lines 54-57, including its trailing blank line, with only the spacing required by gofmt. No replacement, alias or other cleanup. Local search found only the definition; there are no callers or helper-only tests to remove.

## Decisions
- Keep the smallest thing that works; no unused code; no code comments added. Do not touch GoalLoop or goal recovery code. Leave the synced kogen/cli/third_party/kogen-loop/tools/defs.go alone. (source: request)
- The repository's own checks must pass and no behaviour a test of real use covers changes. Keep existing tests unchanged. (evidence: Makefile; scripts/check-commands.txt; .kogen/project.yaml; tools/defs_test.go) (source: request)
- Preserve the formatter-required separator before pathAndContent after removing the four-line block. (evidence: tools/defs.go; scripts/check-commands.txt) (source: request)

## Source comparison
- Addressed request item 1 in the removal scope and formatted deletion scenario. The requested four-line deletion conflicts with go-format only if interpreted as four net lines: gofmt restores one blank separator. The scenario uses the formatted result from the Shape snapshot.
- Addressed acceptance and exclusions in Decisions and Tests: make check remains required, existing model-facing definitions stay unchanged, and the separately built loop work and vendor sync are excluded. No other request omitted or superseded.

## Tests
- Exact removal of the unused helper: Remove strList without changing adjacent definitions (scenario)
- Preserve real use including generic tool schemas: TestGenericDefinitionsMatchTheGolden in tools/defs_test.go and unchanged make check suite (existing)

## Feasibility
- Verified raw four-line deletion against the source. (probe 1: exit 0, 0.0 s)
- Generated preliminary unformatted control data. (probe 2: exit 0, 0.1 s)
- gofmt restored only a blank separator and established the expected formatted file digest. (probe 3: exit 0, 0.0 s)
- Generated formatted control and retained and renamed helper counterexamples. (probe 4: exit 0, 0.1 s)
