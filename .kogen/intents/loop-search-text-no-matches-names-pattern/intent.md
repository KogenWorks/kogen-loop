# Name the pattern when search_text finds nothing

Slug: loop-search-text-no-matches-names-pattern
Model: not applicable — one search_text call is a pure function of its pattern, optional path and the repository it searches; no state is kept between calls
Acceptance:
- .kogen/intents/loop-search-text-no-matches-names-pattern/acceptance.feature
- features/steps/loop-search-text-no-matches-names-pattern__steps.js
- features/steps/loop-search-text-no-matches-names-pattern__driver/main.go

The search_text tool (`Tools.searchText` in `tools/tools.go`) answers a search that finds nothing with the bare `(no matches)`, from two places: git grep exiting with status 1, and git grep reporting hits of which none survive the Go regular-expression filter of `renderMatches`. A model cannot tell from that answer whether its pattern or its path was the cause and often repeats the search. Both places now answer `(no matches for <pattern>)` when the call has no path argument, and `(no matches for <pattern> under <path>)` when it has one. `<pattern>` and `<path>` are the argument values exactly as the caller gave them, like the `(no files under <path>)` answer of list_files. The bare `(no matches)` text is removed, not kept as an alternative.

Nothing else changes: errors (invalid pattern, empty pattern, NUL, missing or outside path) and answers that do have matches are as before, and the tool definition text is unchanged.

## Decisions
- A search_text call that finds nothing answers exactly `(no matches for <pattern>)` with no path argument and `(no matches for <pattern> under <path>)` with a path argument, in both places that returned `(no matches)` (git grep status 1, and hits all removed by the regular-expression filter). (decision: D1, round 1) (constraint: `<pattern>` and `<path>` are the argument values exactly as supplied, with no trimming, normalisation, trailing-slash removal or absolute path) (constraint: the answer is not an error) (evidence: tools/tools.go; tools/defs.go) (source: request)
- Answers with matches and all error answers keep their text. (decision: D2, round 1) (constraint: a result with matches never contains `(no matches`) (evidence: tools/tools.go; tools/tools_test.go) (source: request)
- A `path` argument that is the empty string is treated as no path argument, so the answer never reads `under ` with an empty name; any non-empty path string, including `.`, is named as written. (decision: D3, round 1) (evidence: tools/tools.go) (assumption: the request names only an absent path and a path argument; an empty-string path, which the pathspec helper resolves to the repository root, is treated like an absent one) (source: request)
- The old expectations of `(no matches)` are updated, not kept: `tools/tools_test.go` (the two `absent` cases of `TestListAndSearchRefuseAMissingPath`), `tools/read_contain_test.go` (the `no match` case), `contract/tools_test.go` (the `absent` search), the three golden calls of `tools/testdata/tools_golden.json` whose results are `(no matches)` and are not superseded by a not-found refusal (`zzz-no-such`, `one|two`, and `hi` with path `new`), and the two sentences of `docs/contract/loop-v1.md` that give `(no matches)` as the empty search result and the list of non-error texts. (decision: D4, round 1) (evidence: tools/tools_test.go; tools/read_contain_test.go; contract/tools_test.go; tools/testdata/tools_golden.json; docs/contract/loop-v1.md) (assumption: the request's /conformance tests that pin `(no matches)` are the tests found by search under /contract; conformance/ itself holds no such expectation) (source: request)
- Acceptance seeds a temporary Git repository and calls the real `tools.Tools` search_text through a small Go driver, like the sibling list_files acceptance. (decision: D5, round 1) (evidence: features/steps/loop-list-files-empty-folder-names-folder__steps.js; features/steps/loop-list-files-empty-folder-names-folder__driver/main.go; tools/tools.go) (assumption: a scratch run of the driver against a patched copy gave the expected replies; Kogen readiness is authoritative) (source: request)

## Source comparison
- Addressed: request acceptance 1 (no path, `zzqq_absent_token` absent: exactly `(no matches for zzqq_absent_token)`) is scenario 1.
- Addressed: request acceptance 2 (path `docs`: exactly `(no matches for zzqq_absent_token under docs)`) is scenario 2.
- Addressed: request acceptance 3 (`zz[0-9]+qq`, not a plain literal, so the regular-expression filter site: exactly `(no matches for zz[0-9]+qq)`) is scenario 3.
- Addressed: request acceptance 4 (a word in one tracked file returns its `path:line:text` line and no `(no matches` text) is scenario 4.
- Added from the request's "exactly as the caller gave them": a trailing-slash path `docs/` is echoed unchanged, scenario 5.
- Superseded: the bare `(no matches)` answer, recorded in the tests, golden calls and contract sentences listed in D4. The older acceptance driver `features/steps/l_tool_error_classes.js` of a finished Intent holds its own `(no matches)` string for a scripted fixture; it is not run by this Intent and the Build does not edit it.
- Kept: errors, answers with matches, `(no files)` and `(no files under <path>)` of list_files.

## Tests
- A search that finds nothing names the pattern, and the path when one is given, in the literal path and in the regular-expression filter path, a trailing slash is echoed as written, and a search with matches is unchanged: the five acceptance scenarios (scenario)
- The `absent` cases of `TestListAndSearchRefuseAMissingPath` expect `(no matches for absent under kept.txt)` and `(no matches for absent under emptydir)`: update `tools/tools_test.go` (unit)
- The `no match` case of the search_text table expects `(no matches for absent under src)`: update `tools/read_contain_test.go` (unit)
- The search without a match in the contract suite expects `(no matches for absent)`: update `contract/tools_test.go` (integration)
- The golden search_text calls `zzz-no-such`, `one|two` and `hi` under `new` expect `(no matches for zzz-no-such)`, `(no matches for one|two)` and `(no matches for hi under new)`: update `tools/testdata/tools_golden.json`, replayed by `TestToolsMatchTheElixirResults` (existing)
- Errors, not-found paths and non-empty search results keep their results: the existing tools tests (existing)

## Feasibility
- none
