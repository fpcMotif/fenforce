# Shipment tracking

Backend for following goods from the factory to the buyer. It starts where the sales flow ends: a customer-confirmed project release.
Status: working backend with synthetic tests. The trade rules marked as assumptions below are not company policy.

## Language

- **Shipping order**: one confirmed release of a sales project, with its quantity, Incoterm and deadlines.
- **Lot**: one physical consignment of a shipping order, stored in `shipments`. A partial shipment is an order with more than one lot.
- **Planned date**: the original promise. It never changes, so a delay stays visible.
- **Estimate**: the current expectation. **Actual**: what happened, with evidence.

## Milestones

`productionReady` → `inspectionPassed` → `carrierReceived` → `onBoard` → `departed` → `arrived` → `delivered`.
`bookingConfirmed`, `exportCleared` and `importCleared` run alongside and must finish before the goods can move on.

A late step moves every later step by the planned lead time. An explicit estimate, such as a booked departure, stays put unless the goods cannot make it. A booked arrival moves with its departure.
Each delay names the milestone that caused it and the party to chase.

## Functions

| Function | Use |
| --- | --- |
| `shippingOrders.open` | Start shipping a confirmed release |
| `shippingOrders.planLot` | Plan a lot with all milestone dates |
| `shippingOrders.get` | Progress, forecast, alerts and next steps for one order |
| `shippingOrders.listForProject` | Shipping orders of a sales project |
| `shipments.execute` | Record one command against one lot |
| `shipments.preview` | See a command's effect, or its rejection code, without saving |
| `shipments.split` | Move part of a lot into a new lot |
| `shipments.attention` | Late or blocked lots, worst first |
| `shipments.history` | Who changed what, and when |

Agents should call `preview`, then `execute` with the returned revision and a stable `operationId`. Retrying the same operation is safe.
Queries take `asOfDate` in the user's calendar, so results do not depend on the server's time zone.

## Rules from published practice

| Rule | Source |
| --- | --- |
| Final inspection needs 100% produced and at least 80% packed | [SGS](https://www.sgs.com/en-vn/services/final-random-inspection) |
| Lots on one vessel, voyage and destination are not partial shipments | [UCP 600 article 31](https://library.iccwbo.org/content/tfb/RULES/tfb-ucp600-rules.htm) |
| Point where delivery and risk pass to the buyer | [DHL's Incoterms 2020 guide](https://www.dhl.com/cn-en/home/global-forwarding/help-center/incoterms.html) |
| Separate shipment, transport and equipment events | [DCSA event codes](https://docs.vizionapi.com/docs/dcsa-event-code-types) |

## Assumptions to confirm

- A failed inspection holds the goods; only a sales manager can waive an inspection.
- The delivery date in the quote means the day the goods reach the Incoterm's handover point, not the buyer's door.
- The latest shipment date is checked against loading on board for sea, and carrier receipt for other transport.
- Quantity tolerance is agreed per order, up to 10%. The default UCP 600 tolerance is not applied automatically.
- Under EXW the goods are at the buyer's disposal once inspected, or once produced when no inspection is required.
- Dates are entered by people or agents. No carrier, forwarder or customs system is connected.
