# Trade documents

Turns one shipment record into a commercial invoice, a packing list, data for the export declaration and an application for a certificate of origin.
It also checks any set of trade documents against each other, including papers typed by a carrier, broker or buyer.

It is a standalone package. Nothing in the running Fenforce app calls it yet.

## Use it

```bash
bun install
bun cli.ts generate shipment.json out/   # four HTML documents, documents.json and a check report
bun cli.ts check request.json            # check report for documents from anywhere
bun cli.ts schema shipment               # JSON Schema for the input
bun run check                            # types and tests
bun run benchmark                        # the measurements below
```

`generate` and `check` exit with code 2 when the documents must not be sent.

From code, `generateDocuments(shipment)` and `checkDocuments({ documents })` take and return plain JSON.
An agent tool can publish `shipmentJsonSchema` and `checkRequestJsonSchema` as its input schema.
Neither function reads files, the clock or the network, so both can run inside a Convex query or mutation.

## Reading a report

| Status         | Meaning                                                           |
| -------------- | ----------------------------------------------------------------- |
| `blocked`      | At least one error. Do not send the set.                          |
| `review`       | Only warnings. A person should look.                              |
| `consistent`   | No rule found a problem. Read `notCompared` before relying on it. |
| `insufficient` | One document only, so there was nothing to compare.               |

`notCompared` lists fields that no rule could judge, such as a value printed on one paper only.
`likelyWrong` names a paper only when the others agree with each other.

## What it does not do

- It never chooses an HS code. A person classifies the goods, and the check only finds codes that disagree or changed since an earlier shipment.
- It does not decide whether goods qualify for a trade agreement.
- It does not file declarations or issue certificates. Those two documents are printed as drafts.
- It does not read PDFs or scans. A person or an agent types what the paper shows, and leaves out what it does not show.
- It does not cover export licences, inspection requirements or sanctions.
- It handles one document of each kind per check.

## Where the rules come from

| Rule                                                                      | Source                                                                                                                                                                      |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data on one document must not conflict with another                       | [UCP 600 art. 14(d)](https://www.tradefinanceglobal.com/posts/document-examination-and-conflicts-of-data/)                                                                  |
| Invoice contents, including origin and itemized charges                   | [19 CFR 141.86](https://www.ecfr.gov/current/title-19/chapter-I/part-141/subpart-F/section-141.86)                                                                          |
| Certificate contents, and FOB value only for regional value content       | [RCEP Annex 3B](https://www.mofa.go.jp/files/100129091.pdf)                                                                                                                 |
| Ten-digit code, package count, weights and marks on a Chinese declaration | [GACC 2019 No. 18](https://m.cqn.com.cn/cj/content/2019-01/22/content_6709443.htm)                                                                                          |
| Two decimals below one kilogram, replacing "report as 1"                  | [GACC 2024 No. 30](https://finance.sina.com.cn/roll/2024-09-27/doc-incqqivy7998274.shtml)                                                                                   |
| HS 2028 codes from 1 January 2028                                         | [World Customs Organization](https://www.wcoomd.org/en/topics/nomenclature/instrument-and-tools/hs-nomenclature-2028-edition/amendments-effective-from-1-january-2028.aspx) |

The customs announcements were read as republished copies, and UCP 600 through commentary, because the originals were not reachable.

These choices are assumptions. Confirm them with the company's document clerk or customs broker:

- Weights may differ by less than 1 kg, or by less than 0.01 kg when either is under 1 kg. Volumes may differ by less than 0.1 m³.
- FCA and FAS are declared as FOB, CPT as CFR, and CIP as CIF. The declaration term is left blank for DAP, DPU and DDP.
- A set needs at least an invoice and a packing list.
- Invoices, packing lists and declarations are dated on or before departure.
- An item keeps the HS code it was cleared under before.

## Twenty ideas, measured

The benchmark changes one value at a time in three invented shipments.
Mistakes come from the type of each field, not from the rules, so gaps stay visible.
A false alarm is a finding on one of 20 correct sets, 17 of which contain differences that this package assumes a document clerk accepts.

| Round | Idea                                         | Wrong values caught so far | Blanks caught so far | False alarms | Result   |
| ----- | -------------------------------------------- | -------------------------- | -------------------- | ------------ | -------- |
| 1     | Compare company names, ignoring Ltd/Limited  | 36 of 547 (+36)            | 0 of 377 (+0)        | 0 of 20      | kept     |
| 2     | Compare invoice, contract and credit numbers | 60 of 547 (+24)            | 0 of 377 (+0)        | 0 of 20      | kept     |
| 3     | Compare currency and total                   | 79 of 547 (+19)            | 0 of 377 (+0)        | 0 of 20      | kept     |
| 4     | Compare package counts                       | 88 of 547 (+9)             | 0 of 377 (+0)        | 0 of 20      | kept     |
| 5     | Compare weights, allowing rounding           | 118 of 547 (+30)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 6     | Compare volume and shipping marks            | 143 of 547 (+25)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 7     | Compare delivery term, ports, vessel, date   | 229 of 547 (+86)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 8     | Match items, quantities and units            | 297 of 547 (+68)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 9     | Match item amounts and descriptions          | 327 of 547 (+30)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 10    | Match HS codes and origin per item           | 358 of 547 (+31)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 11    | Redo the invoice arithmetic                  | 378 of 547 (+20)           | 0 of 377 (+0)        | 0 of 20      | kept     |
| 12    | Add up what is inside the packages           | 448 of 547 (+70)           | 15 of 377 (+15)      | 0 of 20      | kept     |
| 13    | Work out FOB from CIF and origin rules       | 458 of 547 (+10)           | 20 of 377 (+5)       | 0 of 20      | kept     |
| 14    | Check HS format, 2028 edition, past codes    | 470 of 547 (+12)           | 20 of 377 (+0)       | 0 of 20      | kept     |
| 15    | Require the fields customs asks for          | 470 of 547 (+0)            | 226 of 377 (+206)    | 0 of 20      | kept     |
| 16    | Check credit limits, dates and transport     | 476 of 547 (+6)            | 226 of 377 (+0)      | 0 of 20      | kept     |
| 17    | Demand letter-for-letter company names       | not added                  | not added            | 20 of 20     | rejected |
| 18    | Demand identical gross weights               | not added                  | not added            | 3 of 20      | rejected |
| 19    | Demand identical goods wording               | not added                  | not added            | 1 of 20      | rejected |
| 20    | Demand identical full HS codes               | not added                  | not added            | 20 of 20     | rejected |

Wrong values: 547 planted, 476 caught, 56 named as unchecked, 15 silent.
Fields left out: 377 planted, 226 caught.

Nothing here was tested on real company documents, so these figures do not predict a real catch rate.

The silent misses are a date wrong by one day, a carton size wrong by a small amount, and an extra or misspelled word after "Shenzhen" or "Munich" in an air route.
The last one is the price of accepting "Shanghai" and "Shanghai, China" as the same port.
Most uncaught blanks are optional fields.
