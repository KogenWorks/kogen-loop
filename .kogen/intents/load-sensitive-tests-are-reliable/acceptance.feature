Feature: Load-sensitive tests are reliable
  This feature verifies that the five load-sensitive Go tests in sys, tools,
  contract and conformance rely on synchronization and progress guards rather
  than fixed short clocks or unsynchronised process observations.

  Scenario: Terminate test passes when Terminate has a 120ms delay
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I run go test on "./sys" matching "^TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM$" with a 120ms delay at the start of Terminate
    Then load-sensitive-tests-are-reliable: the go test run passes and runs "TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM"

  Scenario: Shell wait test passes when runCaptured pauses 200ms before recording start
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I run go test on "./tools" matching "^TestShellWaitRecordsWhyEachWaitEnded$" with a 200ms delay before started in runCaptured
    Then load-sensitive-tests-are-reliable: the go test run passes and runs "TestShellWaitRecordsWhyEachWaitEnded"

  Scenario: Sys test covers latencyGroupGone without /proc
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I verify the sys no-proc process-group absence check
    Then load-sensitive-tests-are-reliable: the sys package passes its no-proc process-group absence check

  Scenario: Contract test covers groupGone after a reap during the scan
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I verify the contract mid-scan reap process-group check
    Then load-sensitive-tests-are-reliable: the contract package passes its mid-scan reap process-group check

  Scenario: Conformance tests cover proc.wait silence guard and request budget progress guard
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I verify the conformance silence and progress guard checks
    Then load-sensitive-tests-are-reliable: the conformance package passes both silence and progress guard checks

  Scenario: Fixed short total timeouts are removed from the updated test files
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I check the updated test files for removed fixed short timeouts
    Then load-sensitive-tests-are-reliable: no removed fixed short timeout remains in the updated test files

  Scenario: Sys backoff test verifies doubling from 2ms to 100ms
    Given load-sensitive-tests-are-reliable: the repository checkout is ready
    When load-sensitive-tests-are-reliable: I verify the sys backoff doubling check
    Then load-sensitive-tests-are-reliable: the sys package passes its backoff doubling check
