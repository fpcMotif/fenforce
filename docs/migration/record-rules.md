# Record rules

## At a glance

Record rules are reusable packs of business rules for one kind of record, such as a quote or an account.
People, imports and AI agents can all run the same rules, and can preview the result before anything is saved.
The code is in [`deployments/convex/convex/recordRules`](../../deployments/convex/convex/recordRules/index.ts).
No live screen or API uses it yet. The tests run it against the real company table.

## What it takes from Salesforce

| Salesforce practice | Here |
| --- | --- |
| [One automation entry point per object](https://architect.salesforce.com/docs/architect/decision-guides/guide/record-triggered) | One rule set per record type, built by `composeRules` |
| Before-save, validation and after-save logic | `setFields`, `check` and `followUp` rules, always in that order |
| Explicit execution order | Pack dependencies, then the order inside each pack |
| Entry criteria that compare old and new values | `fields` and `when` |
| No queries inside loops | The caller loads `facts` once for the whole batch |
| Bypass through a custom permission | `bypassPermission`; a skip also needs a reason |
| [Packages with declared dependencies](https://trailhead.salesforce.com/content/learn/modules/unlocked-packages-for-customers/organize-your-metadata) | `dependsOn` |
| [Clear descriptions for agent actions](https://developer.salesforce.com/blogs/2025/07/best-practices-for-building-agentforce-apex-actions) | `describeRules` returns the rules as plain JSON |

Two checks go further than those guides.
`composeRules` refuses two rules that set the same field, and a `setFields` rule that lists a field in `fields` before a later rule sets it.

## Using it

1. Write packs for a record type and combine them once with `composeRules`.
2. In a mutation, check access, load the records and the facts, then call `planChanges`.
3. If `allowed` is true, save each `after` and carry out its `followUps` in the same transaction.
4. To preview, call `planChanges` from a query and return the plan. `planChanges` never writes.

The caller must do these things, because the rules cannot:

- Check who may read and edit the record.
- Take `bypass.permissions` from the signed-in member, never from the request.
- Remove hidden fields before returning a preview.
- Store `bypassReason` and `bypassedRules` in the audit history.
- Plan the save again inside the mutation, because a preview can be out of date.

List every field a rule reads in `fields`. An unlisted field does not trigger the rule and is not covered by the order check.
Skipping a `setFields` rule keeps whatever value the caller sent for its fields, so give those rules a `bypassPermission` only when that is intended.
The [test packs](../../deployments/convex/testing/quoteRuleFixtures.ts) show a complete example with invented rules and numbers.
