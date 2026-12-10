Feature: The provider input size is a target, not a ceiling

  This feature sends conversations to a local fake provider whose model profile has a target
  input size below 600000 bytes and a context size of 1,000,000 tokens. Each conversation is one
  padded user message, so there is nothing older to condense.

  Scenario: Above the old ceiling
    Given kogen-loop-no-hard-limit: the local fixture model profile is installed
    When kogen-loop-no-hard-limit: a conversation of 600000 bytes with nothing to condense is sent to model "kogen-loop-no-hard-limit-fixture"
    Then kogen-loop-no-hard-limit: the input size target in force is 524288 bytes
    And kogen-loop-no-hard-limit: the request is sent whole in one request

  Scenario: Above the model's size
    Given kogen-loop-no-hard-limit: the local fixture model profile is installed
    When kogen-loop-no-hard-limit: a conversation of 1000000 bytes with nothing to condense is sent to model "kogen-loop-no-hard-limit-fixture"
    Then kogen-loop-no-hard-limit: the request is sent whole in one request
    When kogen-loop-no-hard-limit: a conversation of 1000001 bytes with nothing to condense is sent to model "kogen-loop-no-hard-limit-fixture"
    Then kogen-loop-no-hard-limit: the request is refused and nothing is sent
    And kogen-loop-no-hard-limit: the refusal names the request size and the context size 1000000

  Scenario: Existing checks
    Then kogen-loop-no-hard-limit: the project declares the checks "go-format", "go-test", "go-vet" and "go-build"
    And kogen-loop-no-hard-limit: the configured check "go-format" passes
    And kogen-loop-no-hard-limit: the configured check "go-build" passes
