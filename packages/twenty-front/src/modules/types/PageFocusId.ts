export const PageFocusId = {
  Settings: 'settings',
  WorkspaceActivation: 'workspace-activation',
  SignInUp: 'sign-in-up',
  CreateProfile: 'create-profile',
  InviteTeam: 'invite-team',
  SyncEmail: 'sync-email',
  PlanRequired: 'plan-required',
  RecordShowPage: 'record-show-page',
  RecordIndex: 'record-index',
  PageLayoutPage: 'page-layout-page',
} as const;

export type PageFocusId = (typeof PageFocusId)[keyof typeof PageFocusId];
