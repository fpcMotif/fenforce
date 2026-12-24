import type { Doc } from '../_generated/dataModel';

export {
  requireWorkspaceAdmin as requirePaymentManager,
  requireWorkspaceMember as requirePaymentMember,
} from '../authorization';

// Every payment read and write passes here, so record-level roles have one place to go.
export const canAccessBuyer = (
  member: Doc<'workspaceMembers'>,
  company: Doc<'workspaceCompanies'>,
) => member.workspaceId === company.workspaceId;
