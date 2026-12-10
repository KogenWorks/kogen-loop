# Refuse saving transcripts over the resume limit

Slug: keep-persisted-session-transcripts-resumable
Model: not applicable — the change is one size comparison in a single save call, with no state machine or interacting rules
Acceptance:
- .kogen/intents/keep-persisted-session-transcripts-resumable/acceptance.feature
- features/steps/keep-persisted-session-transcripts-resumable__steps.js
- features/steps/keep-persisted-session-transcripts-resumable__driver/driver_test.go.txt

The persist method of Session in loop/session.go encodes the full transcript and writes it atomically, but never applies the size limit that ResumeSession enforces through the transcriptLimit constant. A long session can therefore save a transcript that resume then rejects. persist now compares the encoded transcript size with transcriptLimit before calling writeAtomic. When the encoded transcript is larger than the limit, persist returns an error that names the encoded size and the limit and does not call writeAtomic, so the transcript file written by the previous successful save stays as it was. A transcript whose encoded size is exactly transcriptLimit is saved and resumes. Nothing is removed or replaced; the resume reader and transcriptLimit are unchanged.

## Decisions
- The check lives in persist, on the encoded bytes (including the trailing newline the encoder adds, which is what ResumeSession measures as the file size), and runs before writeAtomic, so a refused save creates no temporary file and replaces nothing. (decision: D1, round 1) (constraint: the refusal happens before writeAtomic is called) (evidence: loop/session.go) (source: request)
- A transcript is refused only when its encoded size is strictly larger than transcriptLimit; a size exactly equal to the limit is saved, matching the resume reader, which rejects only sizes greater than the limit. (decision: D2, round 1) (constraint: size == transcriptLimit saves without error and resumes) (evidence: loop/session.go; loop/transcript_limit_test.go) (source: request)
- The refusal is an ordinary Go error from persist whose text contains the decimal encoded size and the decimal limit; no new error class, setting or option is added. (decision: D3, round 1)  (evidence: loop/session.go) (assumption: the persistence error needs no sys.Error class or reason beyond a plain error naming the size and the limit) (source: request)
- Acceptance drives persist and ResumeSession from a Go test file overlaid into package loop (a .go.txt driver, as other Intents do), because persist is unexported; the driver measures a small checkpoint file and pads one string field with ASCII bytes so the encoded size is exactly the limit plus 1 or the limit. (decision: D4, round 1) (evidence: loop/transcript_limit_test.go; features/steps/caller_shell_bound.js) (source: request)

## Source comparison
- Request build item 1 (compare encoded size with transcriptLimit before writeAtomic; error and no replacement when over): addressed by D1 and the scenarios "Oversized save refused" and "Earlier checkpoint kept".
- Request acceptance 1 (error names size and limit): addressed by D3 and the step "the error names the transcript size and the limit".
- Request acceptance 2 (previous file unchanged and still resumable): addressed by the scenario "Earlier checkpoint kept" (byte-identical file, directory holds only session.json, ResumeSession returns the same session).
- Request acceptance 3 (exactly at limit saves and resumes; too-strict check rejected): addressed by D2 and the scenario "Largest accepted save resumes", which passes on the unchanged tree and fails a >= check.
- The three scenario names are copied exactly from the request.

## Tests
- A save over the limit returns an error naming the size and the limit: scenario "Oversized save refused" in acceptance.feature (scenario)
- A refused save leaves the earlier transcript byte-identical and resumable: scenario "Earlier checkpoint kept" in acceptance.feature (scenario)
- A save exactly at the limit succeeds and resumes: scenario "Largest accepted save resumes" in acceptance.feature (scenario)
- The resume reader still refuses a transcript above the limit and accepts one exactly at it: TestResumeSessionRefusesATranscriptAboveTheBound and TestResumeSessionAcceptsATranscriptExactlyAtTheBound in loop/transcript_limit_test.go (existing)

## Feasibility
- none
