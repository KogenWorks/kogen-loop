Feature: Consumers of kogen-loop build against its main

  This feature checks what the released consumers of kogen-loop (review, shaping and build) need to compile against it: the exported constants tools.InputBudgetBytes and provider.InputBudgetBytes, while the request target of a complete request stays the per-model default.

  Scenario: A consumer takes its ceilings from the exported constants
    Given release-held-kogen-loop: a consumer program that takes its ceilings from tools.InputBudgetBytes and provider.InputBudgetBytes
    When release-held-kogen-loop: the program is built against this checkout and run
    Then release-held-kogen-loop: the build succeeds
    And release-held-kogen-loop: the program reports "reviewCeiling" as "524288"
    And release-held-kogen-loop: the program reports "probeOutputMaxBytes" as "1048576"
    And release-held-kogen-loop: the program reports "providerCeiling" as "524288"
    And release-held-kogen-loop: the loop module passes go build
    And release-held-kogen-loop: the loop module passes go vet

  Scenario: The request target of a complete request stays the per-model default
    Given release-held-kogen-loop: a consumer program that takes its ceilings from tools.InputBudgetBytes and provider.InputBudgetBytes
    When release-held-kogen-loop: the program is built against this checkout and run
    Then release-held-kogen-loop: the build succeeds
    And release-held-kogen-loop: the program reports "defaultBudget" as "1638400"
    And release-held-kogen-loop: the program reports "over524288.fits" as "true"
    And release-held-kogen-loop: the program reports "over524288.budget" as "1638400"
    And release-held-kogen-loop: the program reports "atDefault.fits" as "true"
    And release-held-kogen-loop: the program reports "pastDefault.fits" as "false"
