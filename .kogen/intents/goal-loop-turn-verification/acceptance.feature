Feature: Goal loop verifies every model turn

  This feature covers the goal loop of the loop package: after every model turn the goal returns the
  unmet items, a non-empty list goes back to the model and the model never decides completion.

  Scenario: A text-only turn runs the goal and gets the full unmet list back
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "All done."}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "Fixed it."}]}]], "goals": [["scenario A fails", "scenario B fails"], []]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 sent 2 model requests
    And goal-loop-turn-verification: phase 0 ran the goal 2 times
    And goal-loop-turn-verification: phase 0 request 2 ends with the user message:
      """
      Goal not reached. Unmet items:
      - scenario A fails
      - scenario B fails
      """
    And goal-loop-turn-verification: phase 0 ends reached

  Scenario: The loop stops green only when the goal returns an empty list
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "function_call", "call_id": "c1", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c2", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "Finished."}]}]], "goals": [["a", "b"], ["b"], []], "trees": ["T1", "T2", "T3"]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 ran the goal 3 times
    And goal-loop-turn-verification: phase 0 request 2 ends with the user message:
      """
      Goal not reached. Unmet items:
      - a
      - b
      """
    And goal-loop-turn-verification: phase 0 request 3 ends with the user message:
      """
      Goal not reached. Unmet items:
      - b
      """
    And goal-loop-turn-verification: phase 0 sent 3 model requests
    And goal-loop-turn-verification: phase 0 ends reached

  Scenario: The stuck tool returns a structured outcome without failing the loop
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "function_call", "call_id": "c1", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "s1", "name": "stuck", "arguments": "{\"reason\": \"The gate needs a credential this sandbox lacks.\", \"affected\": [\"scenarios/login.feature\", \"auth/token.go\"]}"}]], "goals": [["scenario A fails"]]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 sent 2 model requests
    And goal-loop-turn-verification: phase 0 ends stuck
    And goal-loop-turn-verification: phase 0 reports stuck with reason "The gate needs a credential this sandbox lacks." and affected:
      """
      ["scenarios/login.feature", "auth/token.go"]
      """
    And goal-loop-turn-verification: phase 0 reports the unmet list:
      """
      ["scenario A fails"]
      """

  Scenario: An unchanged tree and unmet list climb the ladder and then stop
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "function_call", "call_id": "c1", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c2", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c3", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c4", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c5", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}]], "goals": [["a", "b"], ["a", "b"], ["a", "b"], ["a", "b"], ["a", "b"]], "stronger": true}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 request 3 ends with the user message:
      """
      Goal not reached. Unmet items:
      - a
      - b
      Next open item: a
      """
    And goal-loop-turn-verification: phase 0 request 4 is the single user message:
      """
      INTENT: make the checks pass

      Diff so far:
      diff --git a/f b/f

      Goal not reached. Unmet items:
      - a
      - b
      """
    And goal-loop-turn-verification: phase 0 request 4 has effort medium
    And goal-loop-turn-verification: phase 0 request 5 is the single user message:
      """
      INTENT: make the checks pass

      Diff so far:
      diff --git a/f b/f

      Goal not reached. Unmet items:
      - a
      - b
      """
    And goal-loop-turn-verification: phase 0 request 5 has effort high
    And goal-loop-turn-verification: phase 0 sent 5 model requests
    And goal-loop-turn-verification: phase 0 opened 3 conversations
    And goal-loop-turn-verification: phase 0 ends unchanged
    And goal-loop-turn-verification: phase 0 reports the unmet list:
      """
      ["a", "b"]
      """

  Scenario: A turn that changes the tree resets the ladder
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "function_call", "call_id": "c1", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c2", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c3", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c4", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "function_call", "call_id": "c5", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}]], "goals": [["a", "b"], ["a", "b"], ["a", "b"], ["a", "b"], []], "trees": ["T1", "T1", "T2", "T2"]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 request 4 ends with the user message:
      """
      Goal not reached. Unmet items:
      - a
      - b
      """
    And goal-loop-turn-verification: phase 0 request 5 ends with the user message:
      """
      Goal not reached. Unmet items:
      - a
      - b
      Next open item: a
      """
    And goal-loop-turn-verification: phase 0 opened 1 conversations
    And goal-loop-turn-verification: phase 0 ends reached

  Scenario: Text-only turns never count toward a stop
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "function_call", "call_id": "c1", "name": "read_file", "arguments": "{\"path\":\"a.txt\"}"}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 1"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 2"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 3"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 4"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 5"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 6"}]}], [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "still done 7"}]}]], "goals": [["a"], ["a"], ["a"], ["a"], ["a"], ["a"], ["a"], []]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 returns no error
    And goal-loop-turn-verification: phase 0 opened 1 conversations
    And goal-loop-turn-verification: phase 0 ran the goal 8 times
    And goal-loop-turn-verification: phase 0 sent 8 model requests
    And goal-loop-turn-verification: phase 0 ends reached

  Scenario: Resume opens a fresh conversation with the diff and unmet list instead of replaying the transcript
    Given goal-loop-turn-verification: the script is:
      """
      {
        "files": {"a.txt": "x\n"},
        "intent": "INTENT: make the checks pass",
        "diff": "diff --git a/f b/f",
        "phases": [
          {"mode": "run", "responses": [[{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "FAILED-TURN-MARKER"}]}], [{"type": "function_call", "call_id": "s1", "name": "stuck", "arguments": "{\"reason\": \"The gate needs a credential this sandbox lacks.\", \"affected\": [\"scenarios/login.feature\", \"auth/token.go\"]}"}]], "goals": [["a"]]},
          {"mode": "resume", "responses": [[{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "Fixed."}]}]], "goals": [["a", "b"], []]}
        ]
      }
      """
    When goal-loop-turn-verification: the goal loop runs the script
    Then goal-loop-turn-verification: phase 0 ends stuck
    And goal-loop-turn-verification: phase 1 returns no error
    And goal-loop-turn-verification: phase 1 request 1 is the single user message:
      """
      INTENT: make the checks pass

      Diff so far:
      diff --git a/f b/f

      Goal not reached. Unmet items:
      - a
      - b
      """
    And goal-loop-turn-verification: phase 1 request 1 does not contain "FAILED-TURN-MARKER"
    And goal-loop-turn-verification: phase 1 sent 1 model requests
    And goal-loop-turn-verification: phase 1 ends reached
