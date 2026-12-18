import {
  createEmptyFlatEntityMaps,
  resolveObjectMetadataNameFromTarget,
} from 'src/engine/twenty-orm/domain/workspace-orm-context.domain';
import {
  assertWorkspaceId,
  extractUpsertConflictTargetFilters,
  mergeWorkspaceIdIntoWhereClauses,
  prependWorkspaceIdToCriteria,
  stampWorkspaceIdOnRecordOrRecords,
} from 'src/engine/twenty-orm/domain/workspace-scoped-repository.domain';

describe('twenty-orm pure domain core', () => {
  describe('workspace-scoped-repository domain rules', () => {
    it('rejects empty workspaceId values', () => {
      expect(() => assertWorkspaceId('')).toThrow(
        'workspaceId must be a non-empty string',
      );
      expect(() => assertWorkspaceId('ws-1')).not.toThrow();
    });

    it('merges workspaceId into undefined, object, and array where clauses', () => {
      expect(mergeWorkspaceIdIntoWhereClauses('ws-1', undefined)).toEqual({
        workspaceId: 'ws-1',
      });
      expect(mergeWorkspaceIdIntoWhereClauses('ws-1', { id: 'r-1' })).toEqual({
        workspaceId: 'ws-1',
        id: 'r-1',
      });
      expect(
        mergeWorkspaceIdIntoWhereClauses('ws-1', [
          { id: 'r-1' },
          { id: 'r-2' },
        ]),
      ).toEqual([
        { workspaceId: 'ws-1', id: 'r-1' },
        { workspaceId: 'ws-1', id: 'r-2' },
      ]);
    });

    it('throws when caller embeds workspaceId directly in criteria', () => {
      expect(() =>
        prependWorkspaceIdToCriteria('ws-1', {
          workspaceId: 'ws-other',
          id: 'r-1',
        }),
      ).toThrow('do not include `workspaceId` in the WHERE clause');
    });

    it('stamps workspaceId onto single and batched records', () => {
      expect(
        stampWorkspaceIdOnRecordOrRecords('ws-1', { id: 'r-1', name: 'Acme' }),
      ).toEqual({
        id: 'r-1',
        name: 'Acme',
        workspaceId: 'ws-1',
      });

      expect(
        stampWorkspaceIdOnRecordOrRecords('ws-1', [
          { id: 'r-1' },
          { id: 'r-2' },
        ]),
      ).toEqual([
        { id: 'r-1', workspaceId: 'ws-1' },
        { id: 'r-2', workspaceId: 'ws-1' },
      ]);
    });

    it('extracts cross-workspace conflict target filters only when workspaceId is absent from conflictPaths', () => {
      expect(
        extractUpsertConflictTargetFilters(
          [{ id: 'r-1', slug: 'acme' }, { id: 'r-2' }],
          ['slug'],
        ),
      ).toEqual([{ slug: 'acme' }]);

      expect(
        extractUpsertConflictTargetFilters({ id: 'r-1', slug: 'acme' }, [
          'workspaceId',
          'slug',
        ]),
      ).toEqual([]);
    });
  });

  describe('workspace-orm-context domain rules', () => {
    it('resolves object metadata names from string or entity constructor', () => {
      class CompanyWorkspaceEntity {}

      expect(
        resolveObjectMetadataNameFromTarget('company', (name) => name),
      ).toBe('company');

      expect(
        resolveObjectMetadataNameFromTarget(CompanyWorkspaceEntity, (name) =>
          name.replace('WorkspaceEntity', '').toLowerCase(),
        ),
      ).toBe('company');
    });

    it('creates empty flat entity maps for lite workspace contexts', () => {
      expect(createEmptyFlatEntityMaps()).toEqual({
        byUniversalIdentifier: {},
        universalIdentifierById: {},
        universalIdentifiersByApplicationId: {},
      });
    });
  });
});
