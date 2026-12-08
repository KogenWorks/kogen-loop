# Report a missing path in list_files and

Slug: loop-search-list-missing-path-not-found
Model: not applicable — the change is a stateless refusal rule on one argument, with no state or interacting rules
Acceptance:
- .kogen/intents/loop-search-list-missing-path-not-found/acceptance.feature
- features/steps/loop-search-list-missing-path-not-found__steps.js
- features/steps/loop-search-list-missing-path-not-found__driver/main.go

The helper in tools/tools.go that list_files and search_text share to build the Git pathspec from the optional `path` argument now refuses a path that does not exist under the root. The result is the text `error: <path> does not exist` with the not-found error kind (`not_found`), the same text and kind read_file gives for a missing file, and Git is not run. Before this change such a path reached Git, so list_files answered `(no files)` and search_text answered `(no matches)`, which a model could not tell from a real empty result.

An existing directory or file whose Git result is empty keeps its current empty answer: list_files `(no files)`, search_text `(no matches)`, not errors. Refusals of paths outside the root and other file errors are unchanged. Update docs/contract/loop-v1.md where it describes the `path` argument of list_files and search_text and the not_found error kind, so it says a missing path is refused as not found. Tests that recorded the old empty answer for a missing path are updated to the refusal.

## Decisions
- The shared path-argument helper (Tools.pathspec in tools/tools.go) refuses a path that does not exist under the root with text `error: <path> does not exist` and error kind not_found (the text and kind read_file already gives), before Git runs, so list_files and search_text both refuse it. (decision: D1, round 1) (constraint: Only a path that does not exist is newly refused; root-containment refusals and other file errors keep their text and kinds) (evidence: tools/tools.go; tools/contain.go) (assumption: Git pathspec magic or glob characters in the path argument are now treated as a literal file name, so a glob that matches nothing by name is reported as not existing; the request describes the argument as a path and no existing test uses a glob.) (source: request)
- An existing directory or file whose Git result is empty keeps its current answers: `(no files)` for list_files and `(no matches)` for search_text, neither an error. (constraint: No refusal of empty Git output) (evidence: tools/tools.go) (source: request)
- Existing tests that record the old answer for a missing path are updated to the not-found refusal: tools/read_contain_test.go (list_files missing), tools/tools_extra_test.go (list_files nothing-here) and the replayed golden calls in tools/tools_test.go for missing paths. New coverage is added in tools/tools_test.go. (constraint: Keep the other assertions of those tests) (evidence: tools/read_contain_test.go; tools/tools_extra_test.go; tools/tools_test.go) (source: request)
- The batch scheduler path resolution (readTarget in tools/footprint.go, which also calls contain with missing=true) is not changed. (constraint: tools/footprint.go unchanged) (evidence: tools/footprint.go) (source: request)
- An existing directory or file whose Git result is empty keeps its current answers: `(no files)` for list_files and `(no matches)` for search_text, neither an error. (decision: D2, round 1) (constraint: No refusal of empty Git output) (evidence: tools/tools.go) (assumption: none) (source: request)
- Existing tests that record the old answer for a missing path are updated to the not-found refusal: tools/read_contain_test.go (list_files missing), tools/tools_extra_test.go (list_files nothing-here) and the replayed golden calls in tools/tools_test.go for missing paths. New coverage is added in tools/tools_test.go. (decision: D3, round 1) (constraint: Keep the other assertions of those tests) (evidence: tools/read_contain_test.go; tools/tools_extra_test.go; tools/tools_test.go) (assumption: none) (source: request)
- The batch scheduler path resolution (readTarget in tools/footprint.go, which also calls contain with missing=true) is not changed. (decision: D4, round 1) (constraint: tools/footprint.go unchanged) (evidence: tools/footprint.go) (assumption: none) (source: request)

## Source comparison
- Addressed: request acceptance 1 (list_files on a never-created directory is refused as `error: nosuchdir does not exist`, kind not_found) by D1 and the first scenario.
- Addressed: request acceptance 2 (search_text with a pattern and a missing subdirectory, `error: missing/sub does not exist`, kind not_found) by D1 and the second scenario.
- Addressed: request acceptance 3 (an existing empty directory still answers exactly `(no files)`, not an error, so refusing every empty answer is rejected) by D2 and the third scenario.
- Addressed: request acceptance 4 (an existing file without a matching line still answers exactly `(no matches)`, not an error) by D2 and the fourth scenario.
- Superseded: the old answers `(no files)` / `(no matches)` for a nonexistent path, recorded in tools/read_contain_test.go, tools/tools_extra_test.go and the golden replay of tools/tools_test.go, are replaced by the refusal (D3).

## Tests
- A missing path is refused by list_files and search_text with `error: <path> does not exist` and kind not_found, and a path that exists but gives an empty Git result keeps `(no files)` / `(no matches)`: add cases in tools/tools_test.go that run list_files and search_text through RunClassified on a real temporary Git repository, covering a missing directory, a missing nested subdirectory, an existing empty directory and an existing file without a match (integration)
- Old empty answers for a missing path: update tools/read_contain_test.go, tools/tools_extra_test.go and the golden replay expectations in tools/tools_test.go to the refusal (existing)
- End to end through the tool entry point on a real Git repository: acceptance.feature, its four scenarios (scenario)

## Feasibility
- none
