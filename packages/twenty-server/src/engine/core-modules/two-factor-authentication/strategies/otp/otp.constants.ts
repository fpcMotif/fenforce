import { type TotpContext } from './totp/constants/totp.strategy.constants';

export const OTPStatus = {
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
} as const;

export type OTPStatus = (typeof OTPStatus)[keyof typeof OTPStatus];

export type OTPContext = TotpContext;
