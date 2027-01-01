Feature: Repair short test hang guards in core packages
  This feature ensures that short wall-clock hang guards in conformance and contract tests are raised or removed so they do not fail under heavy parallel runner load, without weakening input timeouts or behavioral assertions.

  Scenario: Shell lifecycle hang guards no longer expire at short deadlines
    Given repair-main-f46e52c0: the repository checkout is ready
    Then repair-main-f46e52c0: the shell lifecycle hang guards exceed their short deadlines
    And repair-main-f46e52c0: the shell empty handle wait exceeds its short deadline

  Scenario: Provider stream test timeouts no longer expire at short deadlines
    Given repair-main-f46e52c0: the repository checkout is ready
    Then repair-main-f46e52c0: the provider stream timeouts exceed their short deadlines

  Scenario: Contract timing guards no longer expire at short deadlines
    Given repair-main-f46e52c0: the repository checkout is ready
    Then repair-main-f46e52c0: the contract provider budget guard no longer fails at twenty seconds
    And repair-main-f46e52c0: the contract sys hang guards exceed their short deadlines
