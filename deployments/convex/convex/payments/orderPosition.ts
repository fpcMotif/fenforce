import { daysBetween } from './calendar';
import type { Gate, OrderTerms, PaymentTerm, Settlement } from './contract';
import {
  letterOfCreditIssues,
  type LetterOfCreditIssue,
  presentationDeadline,
} from './letterOfCredit';
import { convertMinor } from './money';
import { dueDateOf, splitTotal } from './paymentTerms';

// Assumptions: how early to warn, and when a late payment changes hands.
const DUE_SOON_DAYS = 7;
const SHIPMENT_WARNING_DAYS = 14;
const REMINDER_UNTIL_DAYS = 7;
const ESCALATION_UNTIL_DAYS = 30;

const GATES: Gate[] = ['startProduction', 'shipGoods', 'releaseDocuments'];

export type StageState =
  | 'paid'
  | 'overdue'
  | 'dueSoon'
  | 'notYetDue'
  | 'waitingForMilestone';

export type PaymentStage = {
  name: string;
  method: PaymentTerm['method'];
  requiredBefore: Gate | null;
  amountMinor: number;
  receivedMinor: number;
  outstandingMinor: number;
  dueDate: string | null;
  daysOverdue: number;
  state: StageState;
};

export type GateBlocker =
  | { reason: 'CONTRACT_NOT_SIGNED' }
  | { reason: 'PAYMENT_MISSING'; stageName: string; outstandingMinor: number }
  | { reason: 'LETTER_OF_CREDIT_PROBLEM'; issues: LetterOfCreditIssue[] };

export type OrderAction =
  | { code: 'GET_CONTRACT_SIGNED' }
  | {
      code: 'CHASE_OVERDUE_PAYMENT';
      stageName: string;
      outstandingMinor: number;
      daysOverdue: number;
      level: 'remind' | 'escalate' | 'stopNewOrders';
    }
  | {
      code: 'EXPECT_PAYMENT_SOON';
      stageName: string;
      outstandingMinor: number;
      dueDate: string;
    }
  | { code: 'OBTAIN_LETTER_OF_CREDIT' }
  | { code: 'AMEND_LETTER_OF_CREDIT'; issues: LetterOfCreditIssue[] }
  | {
      code: 'ASK_BUYER_TO_ACCEPT_LATE_DOCUMENTS';
      issues: LetterOfCreditIssue[];
    }
  | { code: 'SHIP_BEFORE_CREDIT_DEADLINE'; deadline: string }
  | { code: 'PRESENT_DOCUMENTS_TO_BANK'; deadline: string }
  | { code: 'CLEARED_TO_PROCEED'; gate: Gate };

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

const settledMinor = (settlement: Settlement) =>
  settlement.amountMinor + settlement.bankChargesMinor;

const stageState = (
  outstandingMinor: number,
  dueDate: string | null,
  asOfDate: string,
): StageState => {
  if (outstandingMinor === 0) {
    return 'paid';
  }

  if (dueDate === null) {
    return 'waitingForMilestone';
  }

  const daysLeft = daysBetween(asOfDate, dueDate);

  if (daysLeft < 0) {
    return 'overdue';
  }

  return daysLeft <= DUE_SOON_DAYS ? 'dueSoon' : 'notYetDue';
};

// Money fills the stages in contract order, whatever the buyer wrote on the transfer.
const buildStages = (
  order: OrderTerms,
  receivedMinor: number,
  asOfDate: string,
): PaymentStage[] => {
  let remainingMinor = receivedMinor;
  const amounts = splitTotal(order.totalMinor, order.paymentTerms);

  return order.paymentTerms.map((term, index) => {
    const amountMinor = amounts[index] ?? 0;
    const stageReceivedMinor = Math.min(remainingMinor, amountMinor);
    remainingMinor -= stageReceivedMinor;
    const outstandingMinor = amountMinor - stageReceivedMinor;
    const dueDate = dueDateOf(term, order.milestones);
    const state = stageState(outstandingMinor, dueDate, asOfDate);

    return {
      name: term.name,
      method: term.method,
      requiredBefore: term.requiredBefore,
      amountMinor,
      receivedMinor: stageReceivedMinor,
      outstandingMinor,
      dueDate,
      daysOverdue:
        state === 'overdue' && dueDate !== null
          ? daysBetween(dueDate, asOfDate)
          : 0,
      state,
    };
  });
};

const creditIssuesOf = (
  order: OrderTerms,
  stages: PaymentStage[],
  asOfDate: string,
) => {
  const stage = stages.find(({ method }) => method === 'letterOfCredit');

  return stage === undefined || stage.outstandingMinor === 0
    ? []
    : letterOfCreditIssues(order, stage.amountMinor, asOfDate);
};

const stageBlocker = (
  gate: Gate,
  stage: PaymentStage,
  creditIssues: LetterOfCreditIssue[],
): GateBlocker | null => {
  if (stage.outstandingMinor === 0) {
    return null;
  }

  // A usable credit is the bank's promise to pay, so goods move before the cash arrives.
  // The documents still go only to the bank until it pays.
  if (stage.method === 'letterOfCredit' && gate !== 'releaseDocuments') {
    return creditIssues.length === 0
      ? null
      : { reason: 'LETTER_OF_CREDIT_PROBLEM', issues: creditIssues };
  }

  return {
    reason: 'PAYMENT_MISSING',
    stageName: stage.name,
    outstandingMinor: stage.outstandingMinor,
  };
};

// A later gate repeats the earlier checks, so an override at one step never carries forward.
const gateBlockers = (
  gate: Gate,
  order: OrderTerms,
  stages: PaymentStage[],
  creditIssues: LetterOfCreditIssue[],
): GateBlocker[] => {
  const reachedGates = GATES.slice(0, GATES.indexOf(gate) + 1);
  const stageBlockers = stages
    .filter(
      ({ requiredBefore }) =>
        requiredBefore !== null && reachedGates.includes(requiredBefore),
    )
    .map((stage) => stageBlocker(gate, stage, creditIssues))
    .filter((blocker) => blocker !== null);

  return order.milestones.contractSigned === null
    ? [{ reason: 'CONTRACT_NOT_SIGNED' }, ...stageBlockers]
    : stageBlockers;
};

const chaseLevel = (daysOverdue: number) => {
  if (daysOverdue <= REMINDER_UNTIL_DAYS) {
    return 'remind';
  }

  return daysOverdue <= ESCALATION_UNTIL_DAYS ? 'escalate' : 'stopNewOrders';
};

const paymentActions = (stages: PaymentStage[]): OrderAction[] =>
  stages.flatMap((stage): OrderAction[] => {
    if (stage.state === 'overdue') {
      return [
        {
          code: 'CHASE_OVERDUE_PAYMENT',
          stageName: stage.name,
          outstandingMinor: stage.outstandingMinor,
          daysOverdue: stage.daysOverdue,
          level: chaseLevel(stage.daysOverdue),
        },
      ];
    }

    return stage.state === 'dueSoon' && stage.dueDate !== null
      ? [
          {
            code: 'EXPECT_PAYMENT_SOON',
            stageName: stage.name,
            outstandingMinor: stage.outstandingMinor,
            dueDate: stage.dueDate,
          },
        ]
      : [];
  });

const creditProblemActions = (
  order: OrderTerms,
  issues: LetterOfCreditIssue[],
): OrderAction[] => {
  if (issues.length === 0) {
    return [];
  }

  if (issues.includes('MISSING')) {
    return [{ code: 'OBTAIN_LETTER_OF_CREDIT' }];
  }

  return order.milestones.shipped === null
    ? [{ code: 'AMEND_LETTER_OF_CREDIT', issues }]
    : [{ code: 'ASK_BUYER_TO_ACCEPT_LATE_DOCUMENTS', issues }];
};

const creditDeadlineActions = (
  order: OrderTerms,
  asOfDate: string,
): OrderAction[] => {
  const { letterOfCredit, milestones } = order;

  if (letterOfCredit === null || milestones.documentsPresented !== null) {
    return [];
  }

  if (milestones.shipped !== null) {
    const bankDeadline = presentationDeadline(
      letterOfCredit,
      milestones.shipped,
    );

    return asOfDate <= bankDeadline
      ? [{ code: 'PRESENT_DOCUMENTS_TO_BANK', deadline: bankDeadline }]
      : [];
  }

  const deadline = letterOfCredit.latestShipmentDate;
  const daysLeft = daysBetween(asOfDate, deadline);

  return daysLeft >= 0 && daysLeft <= SHIPMENT_WARNING_DAYS
    ? [{ code: 'SHIP_BEFORE_CREDIT_DEADLINE', deadline }]
    : [];
};

const nextGateOf = ({ milestones }: OrderTerms): Gate | null => {
  if (milestones.shipped !== null) {
    return milestones.documentsReleased === null ? 'releaseDocuments' : null;
  }

  return milestones.productionStarted === null && milestones.goodsReady === null
    ? 'startProduction'
    : 'shipGoods';
};

export const orderPosition = (
  order: OrderTerms,
  settlements: Settlement[],
  asOfDate: string,
) => {
  const receivedMinor = sum(settlements.map(settledMinor));
  const stages = buildStages(order, receivedMinor, asOfDate);
  const creditIssues = creditIssuesOf(order, stages, asOfDate);
  const blockersOf = (gate: Gate) =>
    gateBlockers(gate, order, stages, creditIssues);
  const gates: Record<Gate, GateBlocker[]> = {
    startProduction: blockersOf('startProduction'),
    shipGoods: blockersOf('shipGoods'),
    releaseDocuments: blockersOf('releaseDocuments'),
  };
  const nextGate = nextGateOf(order);
  const outstandingMinor = order.totalMinor - receivedMinor;
  const actions: OrderAction[] = [
    ...(order.milestones.contractSigned === null
      ? [{ code: 'GET_CONTRACT_SIGNED' } as const]
      : []),
    ...paymentActions(stages),
    ...creditProblemActions(order, creditIssues),
    ...(outstandingMinor === 0 ? [] : creditDeadlineActions(order, asOfDate)),
    ...(nextGate !== null && gates[nextGate].length === 0
      ? [{ code: 'CLEARED_TO_PROCEED', gate: nextGate } as const]
      : []),
  ];
  const toBook = (amountMinor: number, rateScaled: number) =>
    convertMinor(amountMinor, order.currency, order.bookCurrency, rateScaled);

  return {
    receivedMinor,
    outstandingMinor,
    overdueMinor: sum(
      stages
        .filter(({ state }) => state === 'overdue')
        .map((stage) => stage.outstandingMinor),
    ),
    bankChargesMinor: sum(
      settlements.map(({ bankChargesMinor }) => bankChargesMinor),
    ),
    // Compares with the rate the sale was priced at. It is not a ledger entry.
    exchangeResultBookMinor: sum(
      settlements.map(
        ({ amountMinor, receiptRateScaled }) =>
          toBook(amountMinor, receiptRateScaled) -
          toBook(amountMinor, order.contractRateScaled),
      ),
    ),
    stages,
    gates,
    nextGate,
    letterOfCreditIssues: creditIssues,
    actions,
  };
};

export type OrderPosition = ReturnType<typeof orderPosition>;
