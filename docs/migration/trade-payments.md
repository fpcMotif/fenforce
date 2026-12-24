# Trade payments

Status: **proposed**. The backend exists in `deployments/convex/convex/payments`; no Fenforce screen uses it yet.
Every number marked "assumed" is invented and needs company confirmation before live use.

## How it works

An order holds payment terms, a contract exchange rate, milestone dates and, when used, a letter of credit.
A receipt is one line on the bank statement. An allocation moves part of a receipt onto an order.
Amounts owed, due dates, gates and next actions are calculated from those records and never stored.

- `payments/orders:get` and `payments/orders:listOpen` return the position, with stable action codes for screens and agents.
- `payments/receipts:suggestOrders` proposes matches with reasons. It never moves money; a person calls `allocate`.
- Three gates close until their money, or a usable letter of credit, is in place: start production, ship goods, release documents.
- An admin can override a gate with a reason. Later gates check again.

## Rules

| Rule | Value | Basis |
| --- | --- | --- |
| Deposit | 30%, or 20% with a letter of credit, due 7 days after signing | Assumed |
| Balance | Due 7 days after shipment or goods ready | Assumed |
| Open account | 60 days after shipment | Assumed |
| Late payment levels | Remind to day 7, escalate to day 30, then advise no new orders | Assumed; advice only, nothing is blocked |
| Bank charge allowance | USD 60, or a similar amount per currency | Assumed |
| Document preparation | 7 days | Assumed |
| Presentation to the bank | 21 calendar days after shipment, never after expiry | UCP 600 article 14(c) |
| Bank examination | Five banking days, shown as 7 calendar days | UCP 600 article 14(b) |
| Payer must be the buyer or the credit's named bank | Admin approval otherwise | Assumed control |

UCP 600 article 29 can extend a deadline when the bank is closed. The code shows the earlier, safer date.
The UCP 600 rules were checked against public summaries, not the licensed ICC text.

The exchange result compares each receipt with the contract rate. It is a sales figure, not a ledger entry.
IFRIC 22 fixes a deposit at the rate on its own receipt date, so accounting needs its own treatment.

## Limits

- Receipts must be in the order's currency.
- Order terms cannot be amended; cancel the order and create a new one.
- Lists read up to 200 open orders and return `isComplete: false` beyond that.
- Changing the company's own bank account with two-person approval is not built.
- Roles are the current `admin` and `member`. `payments/access.ts` is the one place to connect sales roles.
