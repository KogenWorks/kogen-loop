Feature: Repair load-sensitive test deadlines
  This feature keeps the existing tests passing on a slow host.

  Scenario: Deadline tests survive shell commands that start late
    Given repair-main-997220a5: the repository checkout is ready
    Then repair-main-997220a5: with every shell command starting 4 seconds late, package "conformance" passes the tests "TestContextEndTerminatesTheShellGroupBeforeRunReturns,TestShellLifecycleDeadlineStartup,TestDeadlineTerminatesARunningShellGroup"

  Scenario: Shell start waits survive shell commands that start late
    Given repair-main-997220a5: the repository checkout is ready
    Then repair-main-997220a5: with every shell command starting 12 seconds late, package "conformance" passes the tests "TestShellLifecycleYieldSnapshot"
    And repair-main-997220a5: with every shell command starting 12 seconds late, package "contract" passes the tests "TestSysRunContextCancel,TestSysCapturedPartialAndFinished"

  Scenario: Progressing output survives slow sleep commands
    Given repair-main-997220a5: the repository checkout is ready
    Then repair-main-997220a5: with every sleep command taking 0.3 seconds longer, package "conformance" passes the tests "TestProcWaitAllowsProgressAndStopsSilence"
