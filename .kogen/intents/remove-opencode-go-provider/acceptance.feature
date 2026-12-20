Feature: Remove the OpenCode Go subscription provider
  This feature verifies that opencode-go is no longer a built-in provider in kogen-loop, that existing opencode-go selection fails clearly with guidance to change the provider in .kogen/project.yaml without network fallback or deleting saved credentials, and that CLI capabilities and session validation agree with the remaining five providers.

  Scenario: Capabilities lists the remaining providers
    Given remove-opencode-go-provider: the CLI and provider driver are built from this checkout
    When remove-opencode-go-provider: I run kogen-loop capabilities with the json flag
    Then remove-opencode-go-provider: the capabilities provider list is "chatgpt, supergrok, anthropic, openai-compatible, messages-compatible"

  Scenario: CLI and library session refuse opencode-go and list the remaining providers
    Given remove-opencode-go-provider: the CLI and provider driver are built from this checkout
    When remove-opencode-go-provider: I run kogen-loop with a task selecting provider "opencode-go"
    And remove-opencode-go-provider: I create a library session for provider "opencode-go"
    Then remove-opencode-go-provider: the CLI refuses with exit code 2, class "loop", reason "invalid_task", and detail "unknown provider opencode-go; the providers are chatgpt, supergrok, anthropic, openai-compatible, messages-compatible"
    And remove-opencode-go-provider: the library session fails with exit code 2, class "loop", reason "invalid_task", and detail "unknown provider opencode-go; the providers are chatgpt, supergrok, anthropic, openai-compatible, messages-compatible"

  Scenario: Provider catalog, lookup, status, and login omit opencode-go and preserve saved credentials
    Given remove-opencode-go-provider: the CLI and provider driver are built from this checkout
    And remove-opencode-go-provider: a temporary HOME has a saved opencode-go credential file
    When remove-opencode-go-provider: I inspect provider catalog, lookup, status, and login for "opencode-go"
    Then remove-opencode-go-provider: provider catalog names are "chatgpt, supergrok, anthropic, openai-compatible, messages-compatible" and lookup of "opencode-go" is false
    And remove-opencode-go-provider: provider status lines are "chatgpt: not signed in", "supergrok: not signed in", "anthropic: not signed in"
    And remove-opencode-go-provider: provider login for "opencode-go" fails with exit code 4, class "provider", reason "login_failed", and detail "unknown provider opencode-go"
    And remove-opencode-go-provider: the saved opencode-go credential file is unchanged

  Scenario: Existing opencode-go selection fails with project.yaml guidance, no network call, and preserved credentials
    Given remove-opencode-go-provider: the CLI and provider driver are built from this checkout
    And remove-opencode-go-provider: a temporary HOME has a saved opencode-go credential file
    When remove-opencode-go-provider: I exercise Render, Respond, CheckLogin, and RequireLogin for provider "opencode-go" against a local loopback server
    Then remove-opencode-go-provider: each selection call fails with exit code 4, class "provider", reason "refused", and detail "unknown provider opencode-go; change the provider in .kogen/project.yaml"
    And remove-opencode-go-provider: zero HTTP requests reached the local server
    And remove-opencode-go-provider: the saved opencode-go credential file is unchanged
