import { isNonEmptyString } from '@sniptt/guards';

import { evaluateOrderRisk } from './order-risk';
import type { Actor, Decision, DecisionOutcome, OrderRiskInput } from './types';

export type DecisionRequest = {
  holdKey: string;
  outcome: DecisionOutcome;
  reason: string;
  licence?: { reference: string; expiresOn: string };
};

export type DecisionRefusal =
  | 'agent-cannot-decide'
  | 'own-order'
  | 'hold-not-found'
  | 'role-not-allowed'
  | 'outcome-not-allowed'
  | 'reason-required'
  | 'valid-licence-required'
  | 'decision-not-found'
  | 'second-person-required';

export type DecisionResult =
  | { ok: true; decision: Decision }
  | { ok: false; refusal: DecisionRefusal };

const isCalendarDate = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;

const refuse = (refusal: DecisionRefusal): DecisionResult => ({
  ok: false,
  refusal,
});

// The hold is looked up again from current facts, so approving from an old
// screen cannot release something that changed in the meantime.
export const decideHold = (
  input: OrderRiskInput,
  actor: Actor,
  request: DecisionRequest,
): DecisionResult => {
  if (actor.kind === 'agent') return refuse('agent-cannot-decide');
  if (actor.id === input.order.requestedBy) return refuse('own-order');

  const hold = evaluateOrderRisk(input).holds.find(
    (candidate) => candidate.key === request.holdKey,
  );

  if (hold === undefined) return refuse('hold-not-found');
  if (!hold.releasableBy.includes(actor.role)) {
    return refuse('role-not-allowed');
  }
  if (!hold.outcomes.includes(request.outcome)) {
    return refuse('outcome-not-allowed');
  }
  if (!isNonEmptyString(request.reason.trim())) {
    return refuse('reason-required');
  }
  if (
    request.outcome === 'licensed' &&
    (request.licence === undefined ||
      !isNonEmptyString(request.licence.reference.trim()) ||
      !isCalendarDate(request.licence.expiresOn) ||
      request.licence.expiresOn < input.now.slice(0, 10))
  ) {
    return refuse('valid-licence-required');
  }

  return {
    ok: true,
    decision: {
      holdKey: hold.key,
      outcome: request.outcome,
      actorId: actor.id,
      actorRole: actor.role,
      reason: request.reason.trim(),
      decidedAt: input.now,
      licence:
        request.outcome === 'licensed' ? (request.licence ?? null) : null,
      approvedExposureMinor: hold.exposureMinor,
    },
  };
};

export const withdrawDecision = (
  decisions: readonly Decision[],
  actor: Actor,
  request: { holdKey: string; reason: string; now: string },
): DecisionResult => {
  if (actor.kind === 'agent') return refuse('agent-cannot-decide');

  const latest = decisions
    .filter((decision) => decision.holdKey === request.holdKey)
    .sort((left, right) => left.decidedAt.localeCompare(right.decidedAt))
    .at(-1);

  if (latest === undefined || latest.outcome === 'withdrawn') {
    return refuse('decision-not-found');
  }
  if (actor.role !== latest.actorRole) return refuse('role-not-allowed');
  // Undoing a confirmed match can reopen trade with a listed party.
  if (latest.outcome === 'same-party' && actor.id === latest.actorId) {
    return refuse('second-person-required');
  }
  if (!isNonEmptyString(request.reason.trim())) {
    return refuse('reason-required');
  }

  return {
    ok: true,
    decision: {
      holdKey: latest.holdKey,
      outcome: 'withdrawn',
      actorId: actor.id,
      actorRole: actor.role,
      reason: request.reason.trim(),
      decidedAt: request.now,
      licence: null,
      approvedExposureMinor: null,
    },
  };
};
