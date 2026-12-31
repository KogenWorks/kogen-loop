# "No production budget-guard behavior is weakened."
# model: none — only the clock of one test changes; no product state, order or concurrency changes
Feature: TestRequestBudgetGuard is reliable under CPU load

  Scenario: the guard test passes when the test process is starved of CPU
    Given the conformance test binary is built
    When TestRequestBudgetGuard runs 20 times while its process is repeatedly frozen
    Then all 20 guard test runs pass

  Scenario: the guard test passes in repeated runs across all packages
    When go test runs TestRequestBudgetGuard 20 times over all packages
    Then the go test run succeeds

  Scenario Outline: the guard test still catches a broken guard
    Given a guard that <defect>
    When TestRequestBudgetGuard runs against that guard
    Then the guard test fails with "<message>"

    Examples:
      | defect                              | message                                  |
      | never cancels after silence         | guard did not cancel after silence       |
      | cancels with the wrong cause        | guard cause =                            |
      | ignores progress and cancels anyway | guard cancelled during active progress   |

  Scenario: production code is left as it was
    Then no Go file outside the tests differs from the last commit
