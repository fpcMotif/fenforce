import { isReadOnlyToolEntry } from 'src/engine/core-modules/tool-provider/utils/is-read-only-tool-entry.util';

describe('isReadOnlyToolEntry', () => {
  it.each(['find_many', 'find_one', 'group_by'] as const)(
    'should accept %s',
    (operation) => {
      expect(
        isReadOnlyToolEntry({
          executionRef: {
            kind: 'database_crud',
            objectNameSingular: 'company',
            operation,
          },
        }),
      ).toBe(true);
    },
  );

  it.each([
    'create_one',
    'create_many',
    'update_one',
    'update_many',
    'upsert_many',
    'delete_one',
    'delete_many',
  ] as const)('should refuse %s', (operation) => {
    expect(
      isReadOnlyToolEntry({
        executionRef: {
          kind: 'database_crud',
          objectNameSingular: 'company',
          operation,
        },
      }),
    ).toBe(false);
  });

  it('should refuse tools whose effects are unknown', () => {
    expect(
      isReadOnlyToolEntry({
        executionRef: { kind: 'logic_function', logicFunctionId: 'id' },
      }),
    ).toBe(false);
    expect(
      isReadOnlyToolEntry({
        executionRef: { kind: 'static', toolId: 'send_email' },
      }),
    ).toBe(false);
  });
});
