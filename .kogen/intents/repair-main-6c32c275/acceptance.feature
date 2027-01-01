Feature: Repair tight test deadlines in core checks
  This feature removes the remaining tight inner wall-clock assertions from core contract and conformance tests while keeping all functional assertions passing.

  Scenario: TestRunTimeout drops its 10s wall-clock limit
    Given repair-main-6c32c275: contract/sys_test.go exists and TestRunTimeout passes in ./contract
    Then repair-main-6c32c275: check contract-timeout finds no tight wall-clock deadline

  Scenario: TestWaitGoneCountsAnUnreapedZombieAsGone drops its 2s wall-clock limit
    Given repair-main-6c32c275: contract/sys_test.go exists and TestWaitGoneCountsAnUnreapedZombieAsGone passes in ./contract
    Then repair-main-6c32c275: check contract-zombie finds no tight wall-clock deadline

  Scenario: TestDeadlineEndsAHangingRequest drops its 20s wall-clock limit
    Given repair-main-6c32c275: conformance/process_test.go exists and TestDeadlineEndsAHangingRequest passes in ./conformance
    Then repair-main-6c32c275: check process-deadline finds no tight wall-clock deadline

  Scenario: TestShellLifecycleDeadlineStartup drops its tight wall-clock limits
    Given repair-main-6c32c275: conformance/shell_lifecycle_test.go exists and TestShellLifecycleDeadlineStartup passes in ./conformance
    Then repair-main-6c32c275: check startup-deadline finds no tight wall-clock deadline
