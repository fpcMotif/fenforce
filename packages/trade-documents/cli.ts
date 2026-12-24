import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import {
  checkDocuments,
  checkRequestJsonSchema,
  generateDocuments,
  renderDocument,
  shipmentJsonSchema,
  type CheckRequestInput,
  type ShipmentInput,
} from './index';

const USAGE = `Usage:
  bun cli.ts generate <shipment.json> <output folder>
  bun cli.ts check <request.json>
  bun cli.ts schema <shipment|check>`;

const BLOCKED_EXIT_CODE = 2;

const printReport = (report: ReturnType<typeof checkDocuments>) => {
  console.log(JSON.stringify(report, null, 2));
  if (report.status === 'blocked' || report.status === 'insufficient')
    process.exitCode = BLOCKED_EXIT_CODE;
};

const generate = async (inputPath: string, outputFolder: string) => {
  const shipment = (await Bun.file(inputPath).json()) as ShipmentInput;
  const { documents, report } = generateDocuments(shipment);
  await mkdir(outputFolder, { recursive: true });
  await Promise.all([
    ...documents.map((document) =>
      Bun.write(
        join(outputFolder, `${document.kind}.html`),
        renderDocument(document, report),
      ),
    ),
    Bun.write(
      join(outputFolder, 'documents.json'),
      JSON.stringify({ documents }, null, 2),
    ),
  ]);
  printReport(report);
};

const run = async ([command, first, second]: string[]) => {
  if (command === 'generate' && first !== undefined && second !== undefined)
    return generate(first, second);
  if (command === 'check' && first !== undefined)
    return printReport(
      checkDocuments((await Bun.file(first).json()) as CheckRequestInput),
    );
  if (command === 'schema' && (first === 'shipment' || first === 'check'))
    return console.log(
      JSON.stringify(
        first === 'shipment' ? shipmentJsonSchema : checkRequestJsonSchema,
        null,
        2,
      ),
    );
  console.error(USAGE);
  process.exitCode = 1;
};

await run(process.argv.slice(2));
