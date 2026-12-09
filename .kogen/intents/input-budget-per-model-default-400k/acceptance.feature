Feature: Input size before earlier conversation is summarised, per model

  This feature measures a complete request against the input budget of the role's model. A
  model whose profile carries no input budget uses a default of 1,638,400 bytes, a profile may
  carry its own budget, and the model's own input or context limit still lowers the result.

  Scenario: Default
    Given input-budget-per-model-default-400k: the local fixture model profiles are installed
    When input-budget-per-model-default-400k: a conversation of 1600000 bytes is sent to model "fixture-model"
    Then input-budget-per-model-default-400k: the input budget in force is 1638400 bytes
    And input-budget-per-model-default-400k: the conversation is sent whole in one request
    When input-budget-per-model-default-400k: a conversation of 1700000 bytes is sent to model "fixture-model"
    Then input-budget-per-model-default-400k: the conversation is condensed before it is sent

  Scenario: Per model
    Given input-budget-per-model-default-400k: the local fixture model profiles are installed
    When input-budget-per-model-default-400k: a conversation of 1400000 bytes is sent to model "input-budget-fixture-1200k"
    Then input-budget-per-model-default-400k: the input budget in force is 1200000 bytes
    And input-budget-per-model-default-400k: the conversation is condensed before it is sent
    When input-budget-per-model-default-400k: a conversation of 1400000 bytes is sent to model "input-budget-fixture-1638k"
    Then input-budget-per-model-default-400k: the input budget in force is 1638400 bytes
    And input-budget-per-model-default-400k: the conversation is sent whole in one request

  Scenario: Model limit still wins
    Given input-budget-per-model-default-400k: the local fixture model profiles are installed
    When input-budget-per-model-default-400k: a conversation of 850000 bytes is sent to model "input-budget-fixture-limited"
    Then input-budget-per-model-default-400k: the input budget in force is 868928 bytes
    And input-budget-per-model-default-400k: the conversation is sent whole in one request
    When input-budget-per-model-default-400k: a conversation of 900000 bytes is sent to model "input-budget-fixture-limited"
    Then input-budget-per-model-default-400k: the conversation is condensed before it is sent
