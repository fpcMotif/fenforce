# Buying side: supplier comparison and real profit

Status: working backend with tests, no screen in the app yet. Every sample price, rate and supplier in the tests is invented.

The backend compares supplier quotes for one export order by the profit each leaves, records the purchase order, then replaces the plan with real bills until the profit is final.

## Flow

| Step | Function | What it guards |
| --- | --- | --- |
| Open a costing | `dealCostings.create`, `revise` | Edits need the current revision |
| Record offers | `suppliers.create`, `dealCostings.recordQuote` | Old quotes stay; only the newest per supplier counts |
| Share a freight bill | `dealCostings.shareCost` | Split by value, weight or volume; parts always add up to the bill |
| Compare | `dealCostings.compare` | Read-only; every offer carries issue codes and the full breakdown |
| Order | `supplierPurchaseOrders.place` | Caller repeats the profit it saw; a changed profit stops the order |
| Real result | `supplierPurchaseOrders.recordActual`, `profit` | The same bill cannot be recorded twice; `final` is true only when every line is settled |

## Rules taken from sources

- A trading company's refund is the pre-tax amount on the special VAT invoice times the export refund rate. The part not refunded is a business cost. For goods bought from a small-scale taxpayer the refund rate is that taxpayer's levy rate. [Ministry of Finance and State Taxation Administration, Announcement 11 of 2026](https://jiangsu.chinatax.gov.cn/art/2026/1/30/art_23636_12064.html), articles 3 to 5.
- The export date on the customs declaration decides the rate for the listed products. Battery products get 6% until 31 December 2026 and nothing from 1 January 2027. [Announcement 2 of 2026](https://m.gmw.cn/2026-01/09/content_1304297095.htm).
- Export cost per unit of foreign currency (换汇成本) is total export cost in CNY divided by net foreign income at the export port. [LianLian Global](https://global.lianlianpay.com/article/MTE1Mjg0LDBjNw.html).
- Shared landed costs are apportioned by quantity, volume, weight or amount, and estimates are later reversed by actual bills. [Dynamics 365 landed cost](https://learn.microsoft.com/en-us/dynamics365/supply-chain/landed-cost/landed-cost-overview). Quantity is left out here because deals use different units.

## Assumptions to confirm

- Books are in CNY. Goods are bought in China and exported.
- Only workspace admins see supplier prices and profit. Buyer and finance roles do not exist yet.
- Ordering anything but the best offer, or a loss-making one, needs a written reason.
- Stock left over from a minimum order is charged fully to the deal.
- The refund rate is typed in per deal. There is no product code lookup, and a wrong rate gives a wrong profit.
- The refund is capped at the VAT rate on the invoice. This handles small-scale suppliers but is not a tax opinion.
- Seller costs follow Incoterms 2020. FCA assumes delivery away from the factory, so it needs inland freight.
- Interest is simple interest on the money paid out and not yet received. Income tax and overheads are not included.

## Twenty rounds

"Kept" means it is in the code and covered by a test. Trial figures come from 2,000 random deals with three invented offers each, so they show direction, not a forecast.

| Round | Idea | Result |
| --- | --- | --- |
| 1 | Rank by profit, not unit price | Kept. The lowest price was the wrong choice in 191 of 2,000 trials |
| 2 | Count the VAT refund | Kept |
| 3 | Take the refund rate from each supplier's own export date | Kept. It reverses the winner in the battery sample |
| 4 | Warn how much a slipped export date loses | Kept |
| 5 | Treat an invoice without refund as a price difference | Kept |
| 6 | Limit the refund for small-scale suppliers | Kept |
| 7 | Check costs against the delivery term | Kept. Missing costs stop the offer and are never zero |
| 8 | Let a supplier's price cover some shared costs | Kept |
| 9 | Order up to the next price break when it is cheaper | Kept |
| 10 | Charge leftover minimum-order stock to the deal | Kept |
| 11 | Charge interest between paying and being paid | Kept |
| 12 | Show export cost per dollar and break-even rate | Kept. Checked against profit on 500 random deals |
| 13 | Work back to the lowest sell price for a target margin | Kept. Checked on the same 500 deals |
| 14 | Share one bill across several deals | Kept |
| 15 | Replace the plan with real bills | Kept |
| 16 | Make the caller repeat the profit it saw before ordering | Kept. Protects people and AI agents from stale numbers |
| 17 | Score suppliers 60% price and 40% speed | Dropped. It picked a less profitable offer in 753 of 2,000 trials |
| 18 | Split an order between two suppliers | Dropped. It never beat the best single offer in 2,000 trials. It may help when a supplier has a capacity limit, which was not modelled |
| 19 | Simulate the exchange rate thousands of times | Dropped. It gave the same loss chance, 8.4%, as reading the break-even rate once |
| 20 | Fall back to zero when a cost is unknown | Dropped. In the CIF test, forgetting USD 1,000 of freight would overstate profit by CNY 7,000 |
