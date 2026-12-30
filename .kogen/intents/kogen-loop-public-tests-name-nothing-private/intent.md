# Use made-up private names in all public tests

Slug: kogen-loop-public-tests-name-nothing-private
Model: not applicable — replacing literal machine and account names in three existing test step files has no runtime state or interacting rules
Acceptance:
- .kogen/intents/kogen-loop-public-tests-name-nothing-private/acceptance.feature
- features/steps/kogen-loop-public-tests-name-nothing-private__steps.js

Replace real private machine and account names in three public test step files with made-up names of the same forms. Real private names need no longer be caught by the two name-check step files. The author's own name is public and stays in both name-check step files. Earlier records stay unchanged, including their old file digests. Other files are out of scope.

This change edits protected file features/steps/l_public_ready.js: made-up private names.

This change edits protected file features/steps/l-public-tree-private-paths__public.js: made-up private names.

This change edits protected file features/steps/l_parallel_tests_sys.js: made-up private folder path.

## Decisions
- Replace the split runner and host names in `features/steps/l_public_ready.js` and `features/steps/l-public-tree-private-paths__public.js` with made-up names of the same four forms, leaving the rest of each pattern array intact (evidence: features/steps/l_public_ready.js; features/steps/l-public-tree-private-paths__public.js) (assumption: using made-up prefix `example-` with forms `runner`, `laptop-runner`, `linux-laptop`, and `bench-host`) (source: request)
- Replace the real private account name in the folder path inside `features/steps/l_parallel_tests_sys.js` with a made-up account name of the same form (evidence: features/steps/l_parallel_tests_sys.js) (assumption: replacing the account segment with `example-runner`) (source: request)
- Keep the author's own public name pattern in `features/steps/l_public_ready.js` and `features/steps/l-public-tree-private-paths__public.js` unchanged (evidence: features/steps/l_public_ready.js; features/steps/l-public-tree-private-paths__public.js) (source: request)
- Leave all earlier Intent records unchanged, including the pinned file digests in `l-public-tree-private-paths`, and leave every other file out of scope (source: request)
- None of the three edited step files may hold a real private machine or account name, whole or split (source: request)
- Do not repeat the real private machine or account names in this Intent directory or acceptance feature, because the public documentation check scans `.kogen/intents/` (evidence: features/steps/l_public_ready.js) (source: request)

## Source comparison
- Addressed: problem and need for the three named test step files are covered by the two scenarios in `.kogen/intents/kogen-loop-public-tests-name-nothing-private/acceptance.feature` and the three protected-edit declarations above.
- Addressed: acceptance 1 (none of the three holds a real private machine or account name, whole or split) is checked by SHA-256 comparison of raw, concatenation-joined, and alternation-expanded tokens in Scenario "The three step files hold no real private machine or account name".
- Addressed: acceptance 2 (a made-up name of each form placed in a file a name check reads fails that check) is checked by loading both name-check step files and running their real residue callbacks against clean and tainted files in Scenario "Made-up names of each form fail both name checks".
- Addressed: acceptance 3 (every configured check passes) is covered by the configured checks go-format, go-test, go-vet, go-build, and spec.
- Addressed: author's public name stays, checked in Scenario "The three step files hold no real private machine or account name".
- Preserved: earlier records and their old file digests stay unchanged; all other files are out of scope.

## Tests
- None of the three step files holds a real private machine or account name, whole or split: acceptance scenario "The three step files hold no real private machine or account name" (regression)
- The author's own public name pattern remains in both name-check step files: acceptance scenario "The three step files hold no real private machine or account name" (regression)
- A made-up name of each form placed in a file read by either name check fails that check: acceptance scenario "Made-up names of each form fail both name checks" (scenario)
- Go format, tests, vet, build, and spec remain passing: configured checks go-format, go-test, go-vet, go-build, and spec (existing)

## Feasibility
- none
