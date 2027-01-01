# model: none — static provider profile catalog update with no state, ordering, or concurrency protocol
Feature: Add Gemini profile and drop GPT default in kogen-loop

  Scenario: Provider catalog contains a valid Gemini profile entry
    When I load the provider profile catalog
    Then the catalog contains a valid Gemini profile entry with efforts, limits, settings, qualifications, and evidence

  Scenario: gpt-6.1-sol is no longer the default profile
    When I load the provider profile catalog
    Then the first profile model is not "gpt-6.1-sol"

  Scenario: Profile loading and validation tests pass
    When I run the Go provider test suite
    Then the Go test run succeeds with executed tests
