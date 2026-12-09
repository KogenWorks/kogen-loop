# Raise the input budget to a per-model default

Slug: input-budget-per-model-default-400k
Model: not applicable — the change is a fixed numeric default and a lookup of one number in a model profile, with no state transitions
Acceptance:
- .kogen/intents/input-budget-per-model-default-400k/acceptance.feature
- features/steps/input-budget-per-model-default-400k__steps.js
- features/steps/input-budget-per-model-default-400k__collector/input_budget_test.go.txt

The ceiling of one complete model request, after which earlier work is condensed into a summary, stops being one global constant of 524288 bytes (about 130k tokens). Each model has its own input budget: a model profile may carry one, and a model without one uses a default of 1,638,400 bytes (400,000 tokens at 4 bytes per token). The model's own input or context limit minus the output reserve still lowers the result. Out of scope: the summary text, the output reserve, adding models and changing which model a role uses.

The constant `InputBudgetBytes = 524288` in provider/respond.go is removed and replaced by the default; nothing keeps 524288 as a ceiling.

## Decisions
- A model profile's own input budget is the existing `Limits.Bytes` field (JSON `input_bytes`) of provider/profiles.go. Zero or absent means the model has none and gets the default 1,638,400 bytes. `UsableInputBytes` starts from that value and still lowers it to the profile's input limit and to its context limit minus the output reserve. `RequestInputBytes` returns the default for a model without a profile. (decision: D1, round 1) (evidence: provider/profiles.go; provider/profiles.json) (assumption: the existing, currently unused `input_bytes` field is the intended carrier of a profile's own budget) (source: request)
- The two profiles in provider/profiles.json drop their `input_bytes: 524288` value, so those models are bounded by the default and by their own input and context limits instead of by 524288. Adding or changing which models exist is not part of this change. (decision: D2, round 1) (evidence: provider/profiles.json) (assumption: the owner wants the catalog's existing models raised too, not only models without a profile) (source: request)
- Condensation and the refusal of an over-budget request keep reading the per-request measurement (`tools.Measurement.InputBudgetBytes`, produced by `tools.Measure` from `provider.RequestInputBytes` for the role), so /loop/condense.go and /loop/loop.go use the per-model value without a second source; only their comments naming `provider.InputBudgetBytes` change. (decision: D3, round 1) (evidence: loop/loop.go; loop/condense.go; tools/image.go) (source: request)
- `provider.NewRequestBudget` has no model, so it caps `MaxInputBytes` at the default budget (1,638,400 bytes) in place of 524288, and its error message names that value. (decision: D4, round 1) (evidence: provider/budget.go) (assumption: capping at the default is the intended reading of "the per-model value" where no model is known) (source: request)
- tools/image.go no longer references `provider.InputBudgetBytes`: its role-less measurement (`tools.Measure` without a role, `GuardImages`) uses the same default, and no package-level constant named `InputBudgetBytes` remains in provider or tools (the `Measurement.InputBudgetBytes` field stays). Tests and maintained docs that name 524288 (including docs/contract/loop-v1.md) are updated to the new values. (decision: D5, round 1) (evidence: tools/image.go; provider/respond.go) (source: request)
- The acceptance injects three local profile rows (budgets 1,200,000 bytes, 1,638,400 bytes, and 1,638,400 bytes with a 1,000,000-token context) and a collector test through Go's `-overlay`, so no repository file is edited, no provider call or network is used, and no name the Build chooses is asserted. The collector reuses the existing loop test helpers `rbSetup`, `rbHistory`, `rbSummary` and `rbOK` of loop/request_budget_test.go; the Build keeps those helpers and their signatures. (decision: D6, round 1) (evidence: loop/request_budget_test.go; loop/tool_overlap_helpers_test.go) (source: request)

## Source comparison
- `InputBudgetBytes = 524288` in provider/respond.go (the single global ceiling): superseded; removed and replaced by the per-model value with the 1,638,400-byte default, per decisions D1 to D5.
- Default (a model without an input budget measured against 1,638,400 bytes; 1,600,000 sent whole, 1,700,000 condensed): addressed by the scenario "Default".
- Per model (budgets 1,200,000 and 1,638,400 treat one 1,400,000-byte conversation differently): addressed by the scenario "Per model".
- Model limit still wins (a profile whose context limit minus the output reserve is below its budget condenses at that lower value, as `UsableInputBytes` does today): addressed by the scenario "Model limit still wins".
- Removal of `InputBudgetBytes`, update of tools/image.go and of tests naming 524288: addressed by decisions D3 to D5 and the Tests lines.
- Summary text, output reserve, new models and role-to-model selection: omitted as out of scope.

## Tests
- A model without its own budget is measured against 1,638,400 bytes (1,600,000 sent whole, 1,700,000 condensed): the "Default" scenario of the acceptance feature (scenario)
- Two profiles with different budgets treat the same conversation differently: the "Per model" scenario (scenario)
- The model's input or context limit still lowers the budget: the "Model limit still wins" scenario (scenario)
- `UsableInputBytes` and `RequestInputBytes` return the default for no budget, the profile's budget when set, and the lower model limit otherwise: update TestUsableFamilyBound in provider/profiles_test.go with a `Limits{Bytes: ...}` case and the 1,638,400 default (unit)
- A request over the old 524288 ceiling but under the default is sent whole on the unchanged request-budget boundary: update provider/chat_test.go (the 524287/524288/524289 fixture), loop/request_budget_test.go and loop/tool_overlap_compat_test.go to the new default (existing)
- `NewRequestBudget` caps `MaxInputBytes` at the default: update the existing tests that name 524288 in contract/tools_test.go, conformance/climb_levers_test.go and conformance/library_test.go (existing)
- The role-less image measurement uses the default: update tools/image_test.go (existing)

## Feasibility
- none
