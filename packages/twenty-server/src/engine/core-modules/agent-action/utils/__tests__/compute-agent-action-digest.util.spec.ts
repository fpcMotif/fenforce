import { computeAgentActionDigest } from 'src/engine/core-modules/agent-action/utils/compute-agent-action-digest.util';

describe('computeAgentActionDigest', () => {
  it('should ignore key order, which jsonb does not keep', () => {
    expect(
      computeAgentActionDigest('send_email', {
        subject: 'Quote',
        recipients: { to: 'buyer@example.com', cc: '' },
      }),
    ).toBe(
      computeAgentActionDigest('send_email', {
        recipients: { cc: '', to: 'buyer@example.com' },
        subject: 'Quote',
      }),
    );
  });

  it.each([
    ['the tool', 'draft_email', { ids: ['a', 'b'] }],
    ['a value', 'send_email', { ids: ['a', 'c'] }],
    ['list order', 'send_email', { ids: ['b', 'a'] }],
    ['an extra argument', 'send_email', { ids: ['a', 'b'], bcc: 'x' }],
  ])('should change with %s', (_label, toolName, args) => {
    expect(computeAgentActionDigest(toolName, args)).not.toBe(
      computeAgentActionDigest('send_email', { ids: ['a', 'b'] }),
    );
  });

  it('should tell an object from the list of its entries', () => {
    expect(computeAgentActionDigest('t', { filter: { a: 1 } })).not.toBe(
      computeAgentActionDigest('t', { filter: [['a', 1]] }),
    );
  });
});
