# Refuse an empty search_text pattern

Slug: loop-search-text-refuses-empty-pattern
Model: not applicable — the change is a pure function of one call's arguments; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-search-text-refuses-empty-pattern/acceptance.feature
- features/steps/loop-search-text-refuses-empty-pattern__steps.js
- features/steps/loop-search-text-refuses-empty-pattern__driver/main.go

The `search_text` handler (`Tools.searchText` in `tools/tools.go`, the method that runs `git grep` and filters its records with the compiled pattern) accepts an empty pattern string. An empty regular expression matches every line, so the call returns the numbered lines of every file, which is cut output that wastes a model turn. An empty pattern is now refused before any Git command runs, with the text `error: pattern is empty; give a regular expression to search for` and the same error kind as the existing refusal for a pattern that contains a NUL character (the git error kind, `git_failed`).

The empty-pattern check comes after the existing argument checks (a `pattern` that is absent or not a string) and after the `path` checks of the call (outside-root, not-found), so those refusals keep their text, error kind and malformed class when the pattern is also empty. Every non-empty pattern, including a single character such as `.`, behaves as before and still lists `path:number:text` lines.

Build: in `Tools.searchText` add the refusal right after the `t.pathspec(args)` refusal return and before `regexp.Compile`; create `tools/search_empty_pattern_test.go` with Go tests (using the helpers `newRepo`, `write`, `commitAll`, `newTools` of `tools/helper_test.go`, as `tools/search_nul_test.go` does) covering the four acceptance scenarios through `RunClassified`; and in the `search_text` paragraph of `docs/contract/loop-v1.md` state the refusal (text, `git_failed`, order after the argument and path checks) and drop the claim that the empty pattern lists every line of every searched text file (the `-e ""` Git argument of a non-literal pattern stays as is), and add the empty pattern to the `git_failed` row of the error-kind table.

## Decisions
- An empty pattern is refused before any Git command runs; the tool result text is exactly `error: pattern is empty; give a regular expression to search for` and it has the same error kind as the existing refusal for a pattern that contains a NUL character. (constraint: no Git command runs for an empty pattern) (evidence: tools/tools.go; tools/search_nul_test.go) (source: request)
- An absent `pattern` stays a missing-argument refusal (`error: argument pattern must be a string`, malformed class `missing_argument`), never treated as empty. (constraint: the argument check runs before the empty check) (evidence: tools/tools.go) (source: request)
- An empty pattern with a `path` outside the root keeps the existing outside-root refusal: the empty check sits after `t.pathspec(args)`, so argument and path refusals take precedence. (constraint: the empty check is not placed ahead of the argument and path checks) (evidence: tools/tools.go) (source: request)
- Only the empty string is newly refused; the NUL and invalid-pattern refusals are unchanged and no length minimum applies. (constraint: pattern `.` still lists matching `path:number:text` lines) (evidence: tools/tools.go; tools/search_nul_test.go) (source: request)
- The `docs/contract/loop-v1.md` search_text paragraph and error-kind table are updated because they currently say the empty pattern lists every line. (evidence: docs/contract/loop-v1.md) (assumption: the request names only tools.go and the test file, but the contract document states the old behavior and must not contradict the new one) (source: request)
- search_text refuses an empty pattern with text `error: pattern is empty; give a regular expression to search for` and error kind git_failed, placed after the argument and pathspec checks and before regexp.Compile. (decision: D1, round 1) (constraint: absent pattern stays missing_argument) (constraint: outside-root path refusal wins over empty pattern) (constraint: no setting added) (evidence: tools/tools.go; tools/search_nul_test.go; docs/contract/loop-v1.md) (assumption: Docs update is an assumption beyond the named files; probes on a scratch copy of the pre-change tree showed an empty pattern currently lists every line, `.` skips empty lines, absent pattern gives missing_argument and ../outside gives the outside_root text.) (source: request)

## Source comparison
- Addressed: acceptance 1 — a tracked `a.txt` holding `alpha line`, an empty line and `beta line`; `search_text` with an empty pattern returns exactly `error: pattern is empty; give a regular expression to search for` with kind `git_failed` (scenario 1); returning `(no matches)` or a plain error without the kind is rejected by controls.
- Addressed: acceptance 2 — pattern `.` in the same repository returns the `path:number:text` lines `a.txt:1:alpha line` and `a.txt:3:beta line` and is not an error; an implementation refusing short patterns is rejected (scenario 2).
- Addressed: acceptance 3 — pattern argument absent returns `error: argument pattern must be a string` with malformed class `missing_argument` (scenario 3); treating absence as empty is rejected.
- Addressed: acceptance 4 — empty pattern with path `../outside` returns `error: ../outside: path is outside the repository root; reads are confined to the repository root` with kind `outside_root` (scenario 4); an empty check ahead of the path check is rejected.
- Addressed: tests in `tools/search_empty_pattern_test.go`; contract documentation of the refusal.
- Superseded: the documented behavior that an empty pattern lists every line of every searched text file.

## Tests
- An empty pattern is refused with the given text and kind `git_failed`, and a non-empty pattern (`.`) still lists lines: Go tests in `tools/search_empty_pattern_test.go` through `Tools.RunClassified`, plus acceptance scenarios 1 and 2 (integration)
- An absent pattern stays a missing-argument refusal, and an empty pattern with an outside-root path keeps the outside-root refusal: the same Go test file, plus acceptance scenarios 3 and 4 (integration)
- NUL and invalid-pattern refusals keep their text and kind: `TestSearchTextRejectsNULPatterns` in `tools/search_nul_test.go` (existing)

## Feasibility
- none
