# Buyer risk checks

An isolated prototype of the decision "may this order go ahead?" for an international trade company.
It checks everyone on the order against sanctions and export-control lists, checks the buyer's credit, and says who may release each hold.
It is pure TypeScript with no database or network access. It is not connected to the Twenty application.

```bash
bun install --frozen-lockfile
bun run check
```

## How it works

`evaluateOrderRisk` takes one order and its facts and returns `clear`, `held` or `blocked` with a list of holds.
Call it when an order is confirmed and again just before goods ship.

| Check | Result | Who can release it |
| --- | --- | --- |
| Name resembles a list entry | Held | Compliance, by recording "same party" or "different party" |
| Confirmed on a `blocked` list (SDN, DPL) | Blocked | Nobody |
| Confirmed on a `licence` list (Entity List, MEU) | Held | Compliance, with an unexpired licence reference |
| Owned 50% or more by listed parties | Same as being listed, where the list has that rule in force | Same as being listed |
| Smaller listed owner, or the ownership rule is suspended | Held | Compliance |
| Over the credit limit | Held | Credit manager up to 10% over, finance director beyond |
| Unpaid overdue invoice | Held | Credit manager up to 30 days, finance director beyond |
| Required list missing or older than 36 hours | Held | Nobody; load a fresh list |
| Name not in Latin letters | Held | Nobody; enter the registered Latin name |

Four rules apply throughout:

- A hold's key is built from the facts behind it. If the amount, buyer, list entry or ownership rule changes, the old approval no longer matches and the hold returns.
- `decideHold` evaluates the order again before accepting a decision, so an approval from an old screen is refused.
- The person who raised an order cannot release it. An AI agent can read holds but can never release one.
- Decisions are only added. Undoing a confirmed match takes a second compliance person.

When storing this in Convex, read the open orders, evaluate, and accept the order in one mutation. Otherwise two orders accepted at the same moment could each pass the credit check.
Take `Actor` from the signed-in session, never from request data.

## Assumptions to replace

Nothing in `src/policy.ts` is company policy. The credit percentages, day limits, approver roles, match threshold, restricted countries and choice of lists are invented starting points.
Finance and compliance owners must set them.

Which lists legally apply depends on where the seller, goods, currency and buyer are.
A seller in China needs legal advice before refusing a buyer because of a foreign list: [State Council regulations in force since April 2026](https://www.whitecase.com/insight-alert/china-issues-new-countering-improper-extraterritorial-jurisdiction-regulations) can prohibit helping to enforce some foreign measures.
This is one reason a name match goes to a person and never rejects a buyer automatically.

## Rules used, checked 2026-12-24

- [OFAC FAQ 5](https://ofac.treasury.gov/faqs/5): compare the full list entry before treating a name match as real.
- [OFAC FAQ 401](https://ofac.treasury.gov/faqs/401): the 50% ownership rule. Its five worked examples are tests here.
- [BIS Affiliates Rule](https://www.skadden.com/insights/publications/2026/11/bis-extends-suspension-of-affiliates-rule): applies a similar 50% rule to the Entity List and MEU List. It is suspended until 10 January 2027 and has been extended before, so recheck the date in `src/policy.ts`.
- [Consolidated Screening List](https://www.trade.gov/consolidated-screening-list): one daily US government file that covers the five required lists.

## Limits

- The list file parser was tested only on an invented sample. Run it on the real download before relying on it.
- UK, EU, UN and Chinese lists have no parser yet. They can be supplied as further `ListSnapshot` values.
- The benchmark uses generated names. It shows spelling variants are found; it does not measure accuracy on real buyers.
- Ownership is added up within each list, not across lists.
- Goods classification, vessel numbers and bank identifiers are not checked.
