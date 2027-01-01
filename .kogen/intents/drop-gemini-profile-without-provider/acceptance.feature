# model: none — a static profile list with no state, order of events or concurrency
# "The other profiles keep their order and content."
# Acceptance 4: Kogen's spec/features/08-chatgpt.feature belongs to the Kogen repository and cannot run from this checkout; the last scenario checks the compatibility listing those scenarios match.
Feature: The profile list names only models a person can choose

  Scenario: The list has no gemini profile
    When drop-gemini: I read the profile list
    Then drop-gemini: no profile or listing line names "gemini"

  Scenario: ChatGPT is first again and Claude is unchanged
    When drop-gemini: I read the profile list
    Then drop-gemini: the profiles are "chatgpt-sol-6-1, anthropic-sonnet-5-5" in that order
    And drop-gemini: the Claude profile is the one from before

  Scenario: The tests fail for a profile whose provider cannot be looked up
    Given drop-gemini: a copy of this checkout with an added profile for provider "nowhere-provider"
    When drop-gemini: I run the provider tests in that copy
    Then drop-gemini: the tests fail and name "nowhere-provider"

  Scenario: The compatibility listing is the one Kogen's ChatGPT scenarios expect
    When drop-gemini: I read the profile list
    Then drop-gemini: the compatibility listing starts with:
      """
      Official compatibility (text/tool input, normal routes only):
      chatgpt-sol-6-1: chatgpt/gpt-6.1-sol — https://api.openai.com/v1/responses
        shape/high [go-live-2026-10-24]
        build/medium [go-live-2026-10-24]
        review/high [native-go-sol-review-2026-10-24]
      anthropic-sonnet-5-5: anthropic/claude-sonnet-5-5 — https://api.anthropic.com/v1/messages
        review/medium [go-live-2026-10-24]
      Recommended ChatGPT defaults: Shape gpt-6.1-sol/high, Build gpt-6.1-sol/medium, Review gpt-6.1-terra/medium (omitted roles keep these defaults).
      """
