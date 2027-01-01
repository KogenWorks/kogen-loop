# model: none — the request only changes upper bounds in tests; it adds no state, order or concurrency
Feature: kogen-loop timing guards tolerate a loaded host and still catch work that was not stopped

  Scenario: 1. The timing tests pass when a loaded host reports results seconds late
    Given a copy of the repository on a host where stops and completions arrive a few seconds late
    When the sys, provider and tools tests run on that copy
    Then those tests report no failure in "sys_test.go"
    And those tests report no failure in "response_budget_test.go"
    And those tests report no failure in "shell_yield_test.go"

  Scenario: 2. Each upper bound still fails when a stop arrives only after a minute
    Given a copy of the repository on a host where stops and completions arrive 61 seconds late
    When the sys, provider and tools tests run on that copy
    Then those tests fail at 1 place in "sys_test.go"
    And those tests fail at 2 places in "response_budget_test.go"
    And those tests fail at 3 places in "shell_yield_test.go"

  Scenario: 3. The whole test suite passes
    When the whole test suite runs
    Then those tests pass
