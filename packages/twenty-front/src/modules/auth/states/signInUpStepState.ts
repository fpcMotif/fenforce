import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
export const SignInUpStep = {
  Init: 'init',
  Email: 'email',
  Password: 'password',
  EmailVerification: 'emailVerification',
  WorkspaceSelection: 'workspaceSelection',
  WorkspaceCreation: 'workspaceCreation',
  SsoIdentityProviderSelection: 'SSOIdentityProviderSelection',
  TwoFactorAuthenticationVerification: 'TwoFactorAuthenticationVerification',
  TwoFactorAuthenticationProvision: 'TwoFactorAuthenticationProvision',
} as const;

export type SignInUpStep = (typeof SignInUpStep)[keyof typeof SignInUpStep];

export const signInUpStepState = createAtomState<SignInUpStep>({
  key: 'signInUpStepState',
  defaultValue: SignInUpStep.Init,
});
