Feature: Track cut reads that run past EOF
  This feature keeps the read_file response unchanged while treating only its numbered
  file content as file lines when recording a cut or recognising recovery.
  Fixture line i is width copies of x followed by a newline; last_width overrides
  the width of the final line when supplied.

  Scenario: Cut metadata
    Given track-cut-read-recovery-when-a-range-extends: the file and ranged calls are:
      """json
      {"file":{"path":"f.txt","lines":3,"width":1,"last_width":20000},"calls":[{"id":"cut","args":{"path":"f.txt","start_line":1,"end_line":9}}]}
      """
    When track-cut-read-recovery-when-a-range-extends: the public session executes those calls
    Then track-cut-read-recovery-when-a-range-extends: the session completes every read and finish
    And track-cut-read-recovery-when-a-range-extends: the tool result metadata is exactly:
      """json
      [{"call_id":"cut","cut":true,"omitted_lines":[3,3]}]
      """
    And track-cut-read-recovery-when-a-range-extends: the unchanged model texts end with these notices:
      """json
      {"cut":"(end_line 9 is past the end of f.txt; line count: 3)"}
      """

  Scenario: Recovered range
    Given track-cut-read-recovery-when-a-range-extends: the file and ranged calls are:
      """json
      {"file":{"path":"f.txt","lines":600,"width":40},"calls":[{"id":"cut","args":{"path":"f.txt","start_line":1,"end_line":700}},{"id":"recover","args":{"path":"f.txt","start_line":300,"end_line":700}}]}
      """
    When track-cut-read-recovery-when-a-range-extends: the public session executes those calls
    Then track-cut-read-recovery-when-a-range-extends: the session completes every read and finish
    And track-cut-read-recovery-when-a-range-extends: the tool result metadata is exactly:
      """json
      [{"call_id":"cut","cut":true,"omitted_lines":[94,330]},{"call_id":"recover","cut":false,"recovers":[{"call_id":"cut","lines":31}]}]
      """
    And track-cut-read-recovery-when-a-range-extends: the unchanged model texts end with these notices:
      """json
      {"cut":"(end_line 700 is past the end of f.txt; line count: 600)","recover":"(end_line 700 is past the end of f.txt; line count: 600)"}
      """

  Scenario: Notice kept
    Given track-cut-read-recovery-when-a-range-extends: the file and ranged calls are:
      """json
      {"file":{"path":"f.txt","lines":3,"width":1},"calls":[{"id":"read","args":{"path":"f.txt","start_line":2,"end_line":9}}]}
      """
    When track-cut-read-recovery-when-a-range-extends: the public session executes those calls
    Then track-cut-read-recovery-when-a-range-extends: the session completes every read and finish
    And track-cut-read-recovery-when-a-range-extends: the unchanged model texts end with these notices:
      """json
      {"read":"(end_line 9 is past the end of f.txt; line count: 3)"}
      """

  Scenario: Existing checks
    Then track-cut-read-recovery-when-a-range-extends: configured check "go-format" passes
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./api"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./cmd/kogen-loop"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./conformance"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./contract"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/event-envelope-collision-guard__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/kogen-loop-task-refusals-name-the-bad-value__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-bounded-shell-handle-wait__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-list-files-empty-folder-names-folder__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-read-file-notes-end-line-past-end__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-read-file-refuses-empty-path__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-read-file-refuses-oversized-file__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-read-file-refuses-start-line-below-one__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-ambiguity-names-lines__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-empty-old-text-checked-first__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-in-file-tool__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-missing-file-not-found__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-not-found-names-crlf__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-not-found-names-trimmed-match__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-refuses-binary-file__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-refuses-identical-text__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-refuses-oversized-file__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-replace-text-reports-line-on-success__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-search-text-no-matches-names-pattern__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-strict-tool-schema-for-compatible-wires__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-write-file-folder-names-is-folder__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/loop-write-tools-refuse-empty-path__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/provider-usage-invariant-overflow__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/task-duplicate-member-refusal__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/task-field-exact-case__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/track-cut-read-recovery-when-a-range-extends__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/usage-sum-overflow-safe__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./features/steps/write-file-reports-bytes-and-created-or-replaced__driver"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./internal/delivery"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./internal/footprint"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./loop"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./provider"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./sys"
    And track-cut-read-recovery-when-a-range-extends: go-test passes for package "./tools"
    And track-cut-read-recovery-when-a-range-extends: the tested packages cover the configured go-test selection
    And track-cut-read-recovery-when-a-range-extends: configured check "go-vet" passes
    And track-cut-read-recovery-when-a-range-extends: configured check "go-build" passes
