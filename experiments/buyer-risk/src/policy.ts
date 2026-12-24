import type { RiskPolicy } from './types';

// Every number and approver below is an assumption for the prototype. The
// company's finance and compliance owners have to replace them.
export const ASSUMED_POLICY: RiskPolicy = {
  matchThreshold: 0.85,
  maximumListAgeHours: 36,
  requiredSources: ['SDN', 'EL', 'MEU', 'DPL', 'UVL'],
  listRules: {
    SDN: { effect: 'blocked', ownershipRuleFrom: '2014-08-13' },
    DPL: { effect: 'blocked', ownershipRuleFrom: null },
    // The BIS Affiliates Rule is suspended until this date and has already been
    // extended once, so recheck it against the Federal Register.
    EL: { effect: 'licence', ownershipRuleFrom: '2027-01-10' },
    MEU: { effect: 'licence', ownershipRuleFrom: '2027-01-10' },
    UVL: { effect: 'review', ownershipRuleFrom: null },
  },
  restrictedCountryCodes: ['CU', 'IR', 'KP'],
  creditManagerOverLimitBasisPoints: 1000,
  overdueGraceDays: 0,
  overdueDirectorDays: 30,
};
