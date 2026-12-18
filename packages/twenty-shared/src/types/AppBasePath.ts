export const AppBasePath = {
  Settings: '/settings',
  Root: '/',
} as const;

export type AppBasePath = (typeof AppBasePath)[keyof typeof AppBasePath];
