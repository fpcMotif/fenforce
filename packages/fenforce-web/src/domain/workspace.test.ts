import { Option } from 'effect';
import { describe, expect, it } from 'bun:test';
import {
  decodeWorkspaceListPage,
  decodeWorkspaceSummary,
  isBootstrapWorkspaceRole,
  isSalesRole,
  validateWorkspaceName,
} from './workspace.ts';

describe('Workspace domain', () => {
  it('identifies sales roles and bootstrap roles accurately', () => {
    expect(isSalesRole('seller')).toBe(true);
    expect(isSalesRole('manager')).toBe(true);
    expect(isSalesRole('admin')).toBe(false);
    expect(isSalesRole('member')).toBe(false);

    expect(isBootstrapWorkspaceRole('manager')).toBe(true);
    expect(isBootstrapWorkspaceRole('seller')).toBe(true);
    expect(isBootstrapWorkspaceRole('admin')).toBe(true);
    expect(isBootstrapWorkspaceRole('member')).toBe(false);
  });

  it('validates trimmed workspace names between 1 and 120 characters', () => {
    expect(validateWorkspaceName('  Northwind Sales  ')).toEqual(
      Option.some('Northwind Sales'),
    );
    expect(validateWorkspaceName('   ')).toEqual(Option.none());
    expect(validateWorkspaceName('a'.repeat(121))).toEqual(Option.none());
  });

  it('decodes workspace summaries and paginated lists at the Convex boundary', () => {
    expect(
      decodeWorkspaceSummary({
        workspaceId: 'ws-1',
        name: 'Acme',
        role: 'manager',
      }),
    ).toEqual(
      Option.some({ workspaceId: 'ws-1', name: 'Acme', role: 'manager' }),
    );
    expect(decodeWorkspaceSummary(null)).toEqual(Option.none());

    const page = decodeWorkspaceListPage({
      page: [{ workspaceId: 'ws-1', name: 'Acme', role: 'seller' }],
      isDone: false,
      continueCursor: 'cursor-2',
    });

    expect(page).toEqual(
      Option.some({
        items: [{ workspaceId: 'ws-1', name: 'Acme', role: 'seller' }],
        isDone: false,
        continueCursor: 'cursor-2',
      }),
    );
  });
});
