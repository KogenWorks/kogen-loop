Feature: Bound unchanged is-even goal writes
  Each space separates model turns. w writes existing bad bytes, x writes fixed bytes,
  f calls finish, s stuck, b report_blocker and r read_file. Trace fields are outcome,
  unmet, turns, conversations, fresh recovery request numbers, executed calls (x logged as w), goal checks.

  Scenario: Blocker and finish cannot hide identical writes
    When bound-repeated-no-op-goal-writes: run "bwf bwf bwf bwf bwf"
    Then bound-repeated-no-op-goal-writes: the trace equals
      """
      ["unchanged",["failed: Even numbers (line 3)"],5,2,"4","bwfbwfbwfbwfbwf",5]
      """

  Scenario: Repeated write and finish leave checks unmet
    When bound-repeated-no-op-goal-writes: run "wf wf wf wf wf"
    Then bound-repeated-no-op-goal-writes: the trace equals
      """
      ["unchanged",["failed: Even numbers (line 3)"],5,2,"4","wfwfwfwfwf",5]
      """

  Scenario: Separate calls still recover
    When bound-repeated-no-op-goal-writes: run "b w f b w f b w f b w f b w"
    Then bound-repeated-no-op-goal-writes: the trace equals
      """
      ["unchanged",["failed: Even numbers (line 3)"],14,2,"9","bwfbwfbwfbwfbw",14]
      """

  Scenario: Investigation and a verified fix survive recovery and exit claims
    When bound-repeated-no-op-goal-writes: run "wf wf wf s r r r r r wf x"
    Then bound-repeated-no-op-goal-writes: the trace equals
      """
      ["reached",null,11,2,"4","wfwfwfsrrrrrwfw",11]
      """
