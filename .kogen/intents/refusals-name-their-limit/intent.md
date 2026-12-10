# Name the limit in request refusals

Slug: refusals-name-their-limit
Model: not applicable — this changes refusal diagnostics, not the budget's state transitions.
Acceptance:
- .kogen/intents/refusals-name-their-limit/acceptance.feature
- features/steps/refusals-name-their-limit__steps.js
- features/steps/refusals-name-their-limit__driver/main.go

Every refusal in kogen-loop caused by a limit identifies that limit and states its value. When a request is refused because it reached a configured limit, the refusal must name the specific limit and its configured value; omit either and the result is wrong. A generic refusal without the limiting value is not enough. `provider/budget.go` owns the stage-budget limit text. This is diagnostic behavior: do not alter which requests are admitted, limits, dispatch, retry, reservation, error classification, or other behavior.

## Decisions
- Every refusal in kogen-loop caused by a limit identifies that limit and states its value. (decision: D1, round 1) (evidence: provider/budget.go) (source: request)
- The stage request budget's deadline, encoded-input byte limit and request count are distinct limiting causes; the refusal must identify the applicable cause and its configured value. Preserve their existing error class, reason, exit and no-dispatch behavior. (decision: D2, round 1) (evidence: provider/budget.go; docs/contract/loop-v1.md; loop/loop.go) (source: request)
- Preserve the existing request-limit refusals that already identify their limit and value; the requested rule is not limited to the stage-budget examples in the scenario. Every refusal in kogen-loop caused by a limit identifies that limit and states its value. (evidence: provider/respond.go; provider/client.go; provider/errors.go) (source: request)
- Preserve the existing request-limit refusals that already identify their limit and value; the requested rule is not limited to the stage-budget examples in the scenario. An external provider's undisclosed limit is an independent information limit, not a basis to invent a value. (decision: D3, round 1) (evidence: provider/respond.go; provider/client.go; provider/errors.go) (source: request)
- Preserve the existing request-limit refusals that already identify their limit and value; the requested rule is not limited to the stage-budget examples in the scenario. Every refusal in kogen-loop caused by a limit identifies that limit and states its value. (decision: D4, round 1) (evidence: provider/respond.go; provider/client.go; provider/errors.go) (source: request)

## Source comparison
- Addressed: the request's universal rule, the specific-limit and configured-value outcome, and rejection of generic or incomplete refusals are in the outcome and Decisions; the exactly named requested scenario exercises the three stage-budget refusal causes at two configured values each through `loop.Direct` and checks the observable error and lack of dispatch.
- Existing stage-budget behavior and ownership are evidenced by `provider/budget.go` and `docs/contract/loop-v1.md`: the count and byte errors already carry values while the deadline error lacks its configured instant. The contract changes diagnostic content, not limit enforcement. Other limit-caused request refusals remain within the request's stated scope even though the scenario uses representative stage-budget causes.
- Superseded: deadline refusal text that names only the deadline but omits its configured value. No changes to the sibling kogen-shaping, kogen-build or kogen-verification items are requested.

## Tests
- Limit-caused request refusals identify the specific limit and configured value: exercise deadline, encoded input bytes and request-count refusals through the direct requester, including two distinct configured values per cause and no dispatch (regression)
- Other limit-caused request refusals preserve or gain the same diagnostic rule: review and update affected focused tests where needed (unit)

## Feasibility
- evidence: {"id":"refusal-observer","kind":"observer","inputs":["features/steps/refusals-name-their-limit__steps.js"],"observers":["features/steps/refusals-name-their-limit__steps.js"],"checks":[{"name":"good","command":"node features/steps/refusals-name-their-limit__steps.js good","exit":0,"output":"observer accepted named limits and values\n"},{"name":"bad","command":"node features/steps/refusals-name-their-limit__steps.js bad","exit":1,"output":"observer rejected missing names and values\n"}]}
