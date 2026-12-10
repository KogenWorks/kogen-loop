# Track cut reads that run past EOF

Slug: track-cut-read-recovery-when-a-range-extends
Model: .kogen/intents/track-cut-read-recovery-when-a-range-extends/model.qnt invariants=NoNoticeLine,ExactRecovery,NoticeKept seed=1 samples=20 steps=4
Acceptance:
- .kogen/intents/track-cut-read-recovery-when-a-range-extends/acceptance.feature
- features/steps/track-cut-read-recovery-when-a-range-extends__steps.js
- features/steps/track-cut-read-recovery-when-a-range-extends__driver/main.go

Fix the session's recognition of ranged read_file results whose end_line is beyond EOF. In loop/session.go, derive covered file-line ranges and omitted file-line intervals from numbered file content alone, ignoring the trailing EOF notice for line accounting. A subsequent ranged read that also ends beyond EOF must report exactly the previously omitted file lines it delivers as recovered. Preserve the tool response text, including its notice, unchanged on its way to the model, subject to the existing result-size cut. Do not change the read_file response format, the strict numbered parser, the cut policy, or the event schema.

## Decisions
- Derive covered and omitted file-line ranges in loop/session.go from numbered content alone; the trailing end-of-file notice is not a file line. (decision: D1, round 1) (evidence: loop/session.go; tools/tools.go) (source: request)
- When a later ranged read_file call also ends past EOF, the session reports exactly those omitted lines as recovered. (decision: D2, round 1) (evidence: loop/session.go) (source: request)
- The tool response text, including the notice, must reach the model unchanged. Keep the existing size-cut delivery behavior unchanged. (decision: D3, round 1) (evidence: loop/session.go; tools/tools.go) (source: request)
- Every check listed in /.kogen/project.yaml passes; use its existing go-format, go-test, go-vet and go-build commands without weakening them. (decision: D4, round 1) (evidence: .kogen/project.yaml; README.md) (source: request)
- Exercise the public loop.NewSession and Session.Round entry points with real local files and a keyless local openai-compatible scripted provider, following the existing session test convention; no live provider integration changes are needed. (decision: D5, round 1) (evidence: loop/tool_result_elapsed_test.go; provider/compatible_test.go; loop/session.go) (source: request)

## Source comparison
- Addressed — Request Background and Build 1: the session currently sends notice-bearing text to tools.NumberedRange, which requires every line to be numbered. The outcome paragraph and D1 require accounting based on numbered file content only, in loop/session.go, without relaxing that parser or changing delivery.
- Addressed — Request Acceptance 1, Cut metadata: the identically named scenario asserts the omitted file-line interval, including a cut that reaches the final file line. controls.json rejects the counterexample that counts the notice and ends the interval too late.
- Addressed — Request Acceptance 2, Recovered range: the identically named scenario makes both reads end past EOF and checks the exact recovery count and original cut call identity. controls.json rejects a fix that ignores notice-bearing recovery reads.
- Addressed — Request Acceptance 3, Notice kept: the identically named scenario observes the text at the next provider request. It checks the notice's requested end line and actual file line count, and compares whole-text fingerprints against the unmodified read_file response with the existing Cut applied. The cut and recovery scenarios also check their delivered notices.
- Addressed — Request Acceptance 4, Existing checks: the identically named scenario covers all four configured checks from .kogen/project.yaml. To keep every step under 120 seconds, go-test runs once per package and the scenario verifies its package list equals the configured ./... selection; the other checks run verbatim. The normal configured gate also runs go test ./... unchanged. README.md's make check entry delegates to the same commands in scripts/check-commands.txt; that entry remains unchanged.
- Addressed — Request Intent paths, slug, step ownership and sentence prefix: this package uses exactly track-cut-read-recovery-when-a-range-extends, its required Intent directory, directly owned prefixed JavaScript steps and a Go helper in its prefixed helper directory. acceptance.feature declares exactly the four requested Scenario names. No other Intent's bindings are consumed.
- Omitted — no requested behavior. Conflicting or superseded requirements — none. This is a focused session accounting correction, not a retirement of read_file, its EOF notice, or any still-supported range behavior.

## Tests
- Cut metadata: add focused regression coverage for notice-bearing ranged reads cut through the last file line and through a middle interval, observing omitted_lines through Session events (regression)
- Recovered range: add regression coverage for a subsequent notice-bearing read that delivers previously omitted lines, asserting the exact recovers count and cut call identity (regression)
- Notice kept: use the real file tool and Session.Round with a local scripted provider to verify unchanged model-facing text and the trailing end-line and line-count notice for cut and uncut reads (integration)
- Existing checks: retain and run go-format, go-test, go-vet and go-build from .kogen/project.yaml; the existing checks continue covering supported behavior outside this fix (existing)

## Feasibility
- The package-scoped go-test invocations in Existing checks were each run successfully before retention (combined probe exit 0, 160.8 s; each subprocess limited to 110 s).
- All four configured checks passed on the unchanged tree in a local probe (exit 0, 98.9 s including Go version reporting). No external dependency or protocol behavior is changed; the local provider fixture follows the repository's existing compatible-provider tests.
- A scratch correct overlay of loop/session.go produced the asserted cut and recovery metadata through the public session entry point. The generated known-good fixture stores actual observations, not a claim that the unchanged implementation passes. The driver converts decoded integer arguments to the same int64 representation the real tool-call decoder supplies.
- The Quint model typechecked and its three conjoined invariants passed with the declared seed, sample and step counts (exit 0, 1.3 s).
- evidence: {"id":"eof-observer","kind":"observer","inputs":[".kogen/intents/track-cut-read-recovery-when-a-range-extends/observer-good.json","features/steps/track-cut-read-recovery-when-a-range-extends__driver/main.go"],"observers":["features/steps/track-cut-read-recovery-when-a-range-extends__steps.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/track-cut-read-recovery-when-a-range-extends__steps.js --control good","exit":0,"output":"EOF read observer accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/track-cut-read-recovery-when-a-range-extends__steps.js --control bad","exit":1,"output":"EOF read observer rejected all mutations\n"}]}
