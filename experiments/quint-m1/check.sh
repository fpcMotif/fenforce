#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")"
mkdir -p traces

check() {
  local spec=$1 init=$2 invariant=$3
  local trace="traces/${spec%.qnt}-${init}-${invariant}.txt"
  if quint run "$spec" --backend typescript --init "$init" --invariant "$invariant" \
    --max-steps "${MAX_STEPS:-12}" --max-samples "${MAX_SAMPLES:-20000}" --seed "${SEED:-42}" \
    --mbt --verbosity 3 >"$trace" 2>&1; then
    printf 'holds     %-16s %-14s %s\n' "$spec" "$init" "$invariant"
    rm -f "$trace"
  else
    printf 'VIOLATED  %-16s %-14s %s  -> %s\n' "$spec" "$init" "$invariant" "$trace"
  fi
}

for invariant in proposalOrWonHasCloseDate closedWonHasPositiveNet discountInRange netNeverExceedsAmount positiveAmountKeepsPositiveNet; do
  check opportunity.qnt init "$invariant"
done
check opportunity.qnt initAnyStage proposalOrWonHasCloseDate

for invariant in appliedAtMostOnce appliedDiscountInRange neverAppliesCancelled neverAppliesOnTrashedAccount \
  neverAppliesAfterLocalExpiry neverAppliesAfterRevocation neverAppliesLateDecision appliedOnlyFromApproved; do
  check approval.qnt init "$invariant"
done
