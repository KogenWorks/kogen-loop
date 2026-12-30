Feature: Model refusal messages name .kogen/models.yaml and .kogen/local/models.yaml

  This feature checks that unknown-provider, missing base_url, and provider refusal messages direct users to .kogen/models.yaml instead of .kogen/project.yaml, note that .kogen/local/models.yaml wins when it sets that role, name role keys only for shape, build, and review, and keep exit code 4 and the provider's own first error line.

  Scenario: Refusal for shape build and review roles names models.yaml and role keys
    Given model-refusals-name-the-models-file: the refusal driver binary is built
    When model-refusals-name-the-models-file: I trigger a model refusal for roles "shape,build,review"
    Then model-refusals-name-the-models-file: each refusal exits 4 and keeps the provider error first line
    And model-refusals-name-the-models-file: each refusal's hint and selection lines name .kogen/models.yaml and .kogen/local/models.yaml without project.yaml
    And model-refusals-name-the-models-file: each selection line names models.<role>.model and models.<role>.effort

  Scenario: Refusal for other roles omits shape_workers and names models.yaml
    Given model-refusals-name-the-models-file: the refusal driver binary is built
    When model-refusals-name-the-models-file: I trigger a model refusal for roles "read,probe,draft,none"
    Then model-refusals-name-the-models-file: each refusal exits 4 and keeps the provider error first line
    And model-refusals-name-the-models-file: each refusal's hint and selection lines name .kogen/models.yaml and .kogen/local/models.yaml without project.yaml
    And model-refusals-name-the-models-file: no refusal line names shape_workers

  Scenario: Unknown provider message names models.yaml and local override
    Given model-refusals-name-the-models-file: the refusal driver binary is built
    When model-refusals-name-the-models-file: I trigger unknown provider across "CheckLogin,RequireLogin,Render,Respond"
    Then model-refusals-name-the-models-file: each preflight error exits 4 and names .kogen/models.yaml and .kogen/local/models.yaml without project.yaml
    And model-refusals-name-the-models-file: each preflight error names the setting "provider"

  Scenario: Missing base_url message names models.yaml and local override
    Given model-refusals-name-the-models-file: the refusal driver binary is built
    When model-refusals-name-the-models-file: I trigger missing base_url across "CheckLogin,Respond"
    Then model-refusals-name-the-models-file: each preflight error exits 4 and names .kogen/models.yaml and .kogen/local/models.yaml without project.yaml
    And model-refusals-name-the-models-file: each preflight error names the setting "base_url"
