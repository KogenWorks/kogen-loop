# Name models.yaml in model refusal messages

Slug: model-refusals-name-the-models-file
Model: not applicable — this change updates refusal message text only and introduces no state transitions
Acceptance:
- .kogen/intents/model-refusals-name-the-models-file/acceptance.feature
- features/steps/model-refusals-name-the-models-file__steps.js
- features/steps/model-refusals-name-the-models-file__driver/main.go

Update the provider refusal messages for unknown provider, missing `base_url`, role selection, and model/effort refusal hints so they direct users to `.kogen/models.yaml` (with the setting to change) instead of `.kogen/project.yaml`, and state that `.kogen/local/models.yaml` wins when it sets that role. Keep exit code 4 and the provider's own first error line unchanged. Leave messages about settings that belong in `project.yaml` unchanged, and edit no settings file of this repository.

## Decisions
- Update the unknown-provider, missing base_url, selection, and model-hint refusal messages to name .kogen/models.yaml and the setting to change, and note that .kogen/local/models.yaml wins when it sets that role. (decision: D1, round 1) (constraint: Keep exit code 4 and the provider's own first error line unchanged.) (constraint: Edit message text only; edit no settings file of this repository.) (evidence: provider/creds.go; provider/check.go; provider/respond.go) (source: request)
- Name models.<role>.model / models.<role>.effort only for the shape, build, and review roles, and remove the shape_workers selector branch for read, probe, and draft roles. (decision: D2, round 1) (constraint: Do not name a shape_workers key for read, probe, draft, or other non-shape/build/review roles.) (evidence: provider/respond.go; provider/respond_test.go) (source: request)
- Update existing provider tests that assert the old .kogen/project.yaml text in these refusal messages, and update TestNoModelHintOnOtherFailures to check for models.yaml instead of project.yaml. (decision: D3, round 1) (evidence: provider/chat_test.go; provider/check_test.go; provider/compatible_test.go; provider/messages_test.go; provider/respond_test.go) (source: request)

## Source comparison
- Provider refusal model hint (`provider/respond.go` `modelHint`): addressed — names `.kogen/models.yaml` instead of `.kogen/project.yaml` and notes `.kogen/local/models.yaml` wins when it sets that role; keeps exit code 4 and first error line.
- Provider refusal role-selection line (`provider/respond.go` `Respond`): addressed — names `.kogen/models.yaml` and `.kogen/local/models.yaml`; names `models.<role>.model / models.<role>.effort` only for `shape`, `build`, and `review`; drops the `shape_workers` branch for `read`, `probe`, and `draft`.
- Unknown provider message (`provider/creds.go` `unknownProvider`, reached via `CheckLogin`, `RequireLogin`, `Render`, and `Respond`): addressed — names `.kogen/models.yaml`, the `provider` setting, and `.kogen/local/models.yaml`.
- Missing `base_url` message (`provider/check.go` `CheckLogin` and `provider/respond.go` `Respond`): addressed — names `.kogen/models.yaml`, `base_url`, and `.kogen/local/models.yaml`.
- Repository settings files: unchanged — no settings file of this repository is edited.
- Messages about settings that belong in `project.yaml`: unchanged.

## Tests
- Provider refusal model hint and selection lines for shape, build, and review name .kogen/models.yaml, models.<role>.model / models.<role>.effort, and .kogen/local/models.yaml without naming project.yaml: TestRefusalNamesEditableRoleSelection, TestAModelRefusalIsClearAndNotRetried, TestAnthropicErrorsAreClassifiedByStatusKeepingOnlyTheBoundedMessage, TestChatCompletionsErrorsAreClassifiedWithoutFallback, and acceptance scenario (unit)
- Provider refusal model hint and selection lines for other roles name .kogen/models.yaml and .kogen/local/models.yaml without naming project.yaml or shape_workers: TestRefusalNamesEditableRoleSelection and acceptance scenario (unit)
- Non-refusal failures emit no models.yaml hint: TestNoModelHintOnOtherFailures (regression)
- Unknown provider message names .kogen/models.yaml, provider setting, and .kogen/local/models.yaml without naming project.yaml: TestCheckLoginPreflight and acceptance scenario (unit)
- Missing base_url message names .kogen/models.yaml, base_url, and .kogen/local/models.yaml without naming project.yaml: TestCheckLoginPreflight and acceptance scenario (unit)

## Proof size
- One small Go driver (`features/steps/model-refusals-name-the-models-file__driver/main.go`) is used because `kogen-loop`'s CLI validates unknown providers via `cmd/kogen-loop/main.go` rather than `provider.Client`, and there is no existing CLI flag that exposes `provider.Client.CheckLogin`, `provider.RequireLogin`, `provider.Client.Render`, or role-tagged `provider.Client.Respond` refusals directly.

## Feasibility
- none
