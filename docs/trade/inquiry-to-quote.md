# Inquiry to quote

Status: the pricing and checking engine in this change is tested but not connected to a screen or a table.
Every rule marked **assumed** is a common trade practice chosen for this work, not a rule confirmed by the company.

## What the engine does

- `quoteInquiry.ts` refuses a fact whose quoted words are not in the buyer's message, and lists what to ask the buyer next.
- `quotePricing.ts` prices a quote, or returns the reasons it cannot be sent. It also prices several Incoterms from one cost sheet.
- `quoteReply.ts` compares a purchase order with the quote, field by field.

The functions take plain data and return plain data. They use no clock, network or database, so a screen, a Convex function or an AI agent's tool can call the same code. Each issue has a stable `code`, a `path`, a sentence for people and, where one exists, a suggested value.

## Twenty ideas

"Built" means code and tests in this change. "Needs storage" means the idea depends on saved quotes, which this change does not add.

| # | Idea | Verdict | Reason |
| --- | --- | --- | --- |
| 1 | Turn missing inquiry details into questions for the buyer | Built | Quantity, place, currency and timing are often absent |
| 2 | Require an AI reader to cite the buyer's exact words | Built | An invented detail fails the check. A misread of real words still passes, so a person must review facts |
| 3 | Decimal strings instead of floats or cents | Built | Cents cannot hold a price of 0.0375 per piece, and floats drift |
| 4 | Check each Incoterm against transport mode | Built | FAS, FOB, CFR and CIF are for water only. Containers get advice, not a block, because many buyers still ask for FOB |
| 5 | List which costs the seller pays under each Incoterm | Built | Catches both a forgotten freight cost and a cost the buyer should pay |
| 6 | Price all eleven Incoterms from one cost sheet | Built | Answers "FOB and CIF?" in one pass |
| 7 | Solve for insurance instead of adding it on top | Built | Cover is 110% of a price that already includes the premium |
| 8 | Minimum quantity, carton multiples and an orderable suggestion | Built | A refusal without a number costs another email |
| 9 | Say when a larger order costs no more | Built | 4,600 pieces can cost more than 5,000 at the next price tier |
| 10 | Lock the exchange rate, its source and time, plus a buffer | Built | The quote can be explained later. The buffer size is a company decision |
| 11 | Stop a firm quote from outliving its freight price | Built | Otherwise the seller carries the freight risk |
| 12 | Validity as a moment with a time zone | Built | "31 January" ends at different times for each party |
| 13 | Credit the sample fee against a large enough order | Built | **Assumed**: the fee is credited only in the same currency |
| 14 | Treat a changed purchase order as a counter-offer | Built | CISG article 19 counts price, payment, quantity and delivery as material |
| 15 | Immutable numbered versions | Needs storage | Matches how Dynamics 365 revises active quotes |
| 16 | Firm quotes cannot be withdrawn before they expire | Needs storage | **Assumed** from CISG article 16(2). Needs a legal check for the company's markets |
| 17 | Re-price open quotes when rates move | Rejected | It would change an offer the buyer already holds |
| 18 | Several currencies inside one quote | Rejected | No single total to accept. Send two quotes instead |
| 19 | Let an agent send quotes by itself | Rejected | A sent offer can bind the company, so a person issues it |
| 20 | Container fill and freight estimates | Parked | Belongs with shipping, and needs real carton sizes |

## Assumed rules to confirm

- Unit prices show two more decimals than the currency and round up, so rounding does not eat margin.
- The exchange buffer can be 0% to 20%, and the insurance rate up to 10%.
- In a comparison, FCA means handover at the seller's premises, and CPT or CIP means carriage to the arrival port.
- DDP includes import taxes. Parties can agree to leave out VAT, which the engine does not model.
- No discount limit or approval is applied here.

## Evidence

`bunx vitest run convex/quote` from `deployments/convex` runs the tests. They include hand-calculated totals and 5,000 generated quotes with a fixed seed, checked for adding up and for never landing below cost beyond half a cent per line.

## Sources

- [KVK on Incoterms 2020](https://kvk.nl/en/international/incoterms-2020-everything-you-need-to-know): transport modes, containers and insurance classes
- [CISG text at Pace](https://iicl.law.pace.edu/node/32129): articles 14 to 19
- [Pro forma invoice, trade.gov](https://trade.gov/pro-forma-invoice): what a quote must show
- [Quotes in Dynamics 365 Sales](https://learn.microsoft.com/en-us/training/modules/process-sales-orders-dynamics-365-sales/2-quotes-and-quote-management): draft, active and revised states
- [CIF guide, Trade Finance Global](https://www.tradefinanceglobal.com/freight-forwarding/incoterms/cif-price-cost-insurance-and-freight/): cover of at least 110% of the invoice value
