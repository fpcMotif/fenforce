import { hasSameAffectedRecords } from 'src/engine/core-modules/agent-action/utils/has-same-affected-records.util';

const buildAffectedRecords = (
  recordIds: string[],
  count = recordIds.length,
) => ({
  count,
  records: recordIds.map((recordId) => ({
    objectNameSingular: 'company',
    recordId,
    displayName: recordId,
  })),
});

describe('hasSameAffectedRecords', () => {
  it('should accept the same records in any order', () => {
    expect(
      hasSameAffectedRecords(
        buildAffectedRecords(['a', 'b']),
        buildAffectedRecords(['b', 'a']),
      ),
    ).toBe(true);
    expect(hasSameAffectedRecords(null, null)).toBe(true);
  });

  it.each([
    ['one was swapped for another', buildAffectedRecords(['a', 'c'])],
    ['one is gone', buildAffectedRecords(['a'])],
    ['more match than could be listed', buildAffectedRecords(['a', 'b'], 300)],
    ['they can no longer be read', null],
  ])('should refuse when %s', (_label, current) => {
    expect(
      hasSameAffectedRecords(buildAffectedRecords(['a', 'b']), current),
    ).toBe(false);
  });
});
