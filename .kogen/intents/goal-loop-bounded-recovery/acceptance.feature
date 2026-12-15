Feature: Recover once from repeated inactive goal turns

  Scenario: Text-only stop boundary
    When goal-loop-bounded-recovery: the caller runs "ttt!"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["original", "build:1:start", "original:1:1:10", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B", "original:2:2:20", "check", "original", "build:5:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:3:3:30", "check", "original", "build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B"], "end", null, 0, 0, 6, 60, 6, 18, 6]
      """

  Scenario: Read then text stop boundary
    When goal-loop-bounded-recovery: the caller runs "rtt!"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["original", "build:1:start", "original:1:1:10", "read", "check", "original", "build:4:Goal not reached. Unmet items:\n- A\n- B", "original:2:2:20", "check", "original", "build:6:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:3:3:30", "check", "original", "build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B"], "end", null, 0, 0, 6, 60, 6, 18, 6]
      """

  Scenario: Inaction after recovery
    When goal-loop-bounded-recovery: the caller runs "ttttt"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["original", "build:1:start", "original:1:1:10", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B", "original:2:2:20", "check", "original", "build:5:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:3:3:30", "check", "original", "build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B", "original:4:4:40", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:5:5:50", "check"], "unchanged", ["A", "B"], 5, 2, 15, 150, 15, 45, 15]
      """

  Scenario: Read breaks inactivity until green
    When goal-loop-bounded-recovery: the caller runs "ttttrtg"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["original", "build:1:start", "original:1:1:10", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B", "original:2:2:20", "check", "original", "build:5:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:3:3:30", "check", "original", "build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B", "original:4:4:40", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:5:5:50", "read", "check", "original", "build:6:Goal not reached. Unmet items:\n- A\n- B", "original:6:6:60", "check", "original", "build:8:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:7:7:70", "check"], "reached", null, 7, 2, 28, 280, 28, 84, 28]
      """

  Scenario: Resume checks before recovering
    When goal-loop-bounded-recovery: the caller runs "sttt"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["check", "original", "build:1:Intent\n\nDiff so far:\nD1\n\nGoal not reached. Unmet items:\n- A\n- B", "original:1:1:10", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:2:2:20", "check", "original", "build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B", "original:3:3:30", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:4:4:40", "check"], "unchanged", ["A", "B"], 4, 2, 10, 100, 10, 30, 10]
      """

  Scenario: Cancel during recovery
    When goal-loop-bounded-recovery: the caller runs "ctt"
    Then goal-loop-bounded-recovery: the attempt trace is
      """
      [["original", "build:1:start", "original:1:1:10", "check", "original", "build:3:Goal not reached. Unmet items:\n- A\n- B", "original:2:2:20", "check", "original", "build:5:Goal not reached. Unmet items:\n- A\n- B\nUse a tool to investigate or repair the failure.", "original:3:3:30", "check"], "cancelled", null, 0, 0, 6, 60, 6, 18, 6]
      """
