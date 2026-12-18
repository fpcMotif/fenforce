export const SignInUpMode = {
  SignIn: 'sign-in',
  SignUp: 'sign-up',
} as const;

export type SignInUpMode = (typeof SignInUpMode)[keyof typeof SignInUpMode];
