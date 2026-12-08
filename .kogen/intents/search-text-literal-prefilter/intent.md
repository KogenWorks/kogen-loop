# Prefilter literal search_text patterns in Git

Slug: search-text-literal-prefilter
Model: not applicable — the change is a stateless choice of the Git arguments for one search call
Acceptance:
- .kogen/intents/search-text-literal-prefilter/acceptance.feature
- features/steps/search-text-literal-prefilter__steps.js
- features/steps/search-text-literal-prefilter__driver/main.go

The `search_text` method of `tools/tools.go` runs `git grep` through the Git runner. It always passes the empty pattern, so Git returns every line of every searched text file and Go filters afterwards. A pattern that is non-empty and plain literal is now passed to Git itself with fixed-string matching (`-F`, with the literal as the `-e` argument), so Git returns only the lines that contain it. A pattern is plain literal when Go's `regexp` reports the whole pattern as its literal prefix (`regexp.Regexp.LiteralPrefix` returns complete). Every other pattern, and the empty pattern, keeps the empty-pattern route with `-E -e ""`. The result is unchanged for every pattern: the same Go filter still decides which records are kept, Git's status 1 (no match) is still `(no matches)` and not an error, and tracked and untracked files are still searched (`--untracked`). `docs/contract/loop-v1.md` describes the literal route next to its existing sentence about the empty pattern. No option or setting selects the route, and nothing is retired.

## Decisions
- The route is chosen by `LiteralPrefix` of the compiled regexp: complete and non-empty goes to Git with `-F` and `-e <literal>` and without `-E` and without an empty `-e`; anything else keeps `-E -e ""` with no `-F`. (decision: D1, round 1) (evidence: tools/tools.go; tools/git.go) (source: request)
- The Go-side filter, `--untracked`, `-z -n -I`, the pathspec and the status-1 handling stay unchanged on both routes, so results do not change, only how much Git returns. (decision: D2, round 1) (evidence: tools/tools.go) (source: request)
- The fixed string handed to Git is the literal prefix itself (the pattern with its regexp escapes removed), which equals the pattern for a plain literal such as `needle_42`. (decision: D3, round 1) (evidence: tools/tools.go) (assumption: a pattern with escaped literals such as `a\.b` is searched for the text `a.b`, as the Go filter already does) (source: request)
- The caller contract keeps its sentence about the empty pattern and adds the literal route in the same passage right after it. (decision: D4, round 1) (evidence: docs/contract/loop-v1.md) (source: request)
- Acceptance drives search_text through a small Go collector in the Intent's own driver directory: a recording Git runner for the argument scenarios and a real temporary Git repository for the result scenarios, following the existing collector convention. (decision: D5, round 1) (evidence: features/steps/list_files_quoted_paths_driver.go; features/steps/search_text_regex_dialect.js) (source: request)

## Source comparison
- Addressed: literal pattern reaches Git in place of the empty pattern (`-F`, `-e needle_42`, no empty `-e`); Decision D1 and scenario "A literal pattern reaches Git in place of the empty pattern".
- Addressed: regexp syntax such as `foo.*bar` keeps the empty `-e` and no `-F`; Decision D1 and scenario "A pattern with regexp syntax is searched by listing every line".
- Addressed: real repository with one tracked and one untracked file returns exactly the `alpha_beta` lines as `<path>:<number>:<text>`; scenario "A literal search in a real repository returns the exact matching lines".
- Addressed: absent literal returns `(no matches)` with no error kind; scenario "A literal that appears nowhere reports no matches".
- Addressed: the contract document describes the literal route next to the empty-pattern sentence; the first scenario also checks the passage.
- Omitted by the request: no new option, flag or environment variable; no change to the empty route, the Go filter or error texts.

## Tests
- A literal pattern is passed to Git as `-F -e <literal>` with no empty `-e`: recording Git runner through search_text (scenario)
- A pattern with regexp syntax keeps `-e ""` and no `-F`: recording Git runner through search_text (scenario)
- A literal search returns the exact lines of the tracked and the untracked file and omits other lines: real temporary Git repository (scenario)
- A literal found nowhere is `(no matches)` with no error kind: real temporary Git repository (scenario)
- The contract describes the literal route next to the empty-pattern sentence: read of docs/contract/loop-v1.md (scenario)
- Update the unit tests of `tools` only where they pin the old always-empty-pattern argument list: existing search_text tests (existing)

## Feasibility
- none
