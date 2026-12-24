import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import {
  CONTACT_LAST_NAME_MAX_LENGTH,
  decodeContactHistoryPage,
  decodeContactLifecycleResult,
  decodeContactListPage,
  decodeContactRecord,
  isMalformedConvexIdError,
  isUnavailableAccountFilterError,
  validateContactEmail,
  validateContactLastName,
  validateContactSearch,
} from './contact.ts';

describe('Contact domain', () => {
  it('validates last names and normalizes optional emails matching Convex rules', () => {
    expect(validateContactLastName('   ')).toEqual(Option.none());
    expect(
      validateContactLastName('x'.repeat(CONTACT_LAST_NAME_MAX_LENGTH + 1)),
    ).toEqual(Option.none());
    expect(validateContactLastName('  Lin  ')).toEqual(Option.some('Lin'));

    expect(validateContactEmail(null)).toEqual(Option.some(null));
    expect(validateContactEmail('   ')).toEqual(Option.some(null));
    expect(validateContactEmail('lin@acme.example')).toEqual(
      Option.some('lin@acme.example'),
    );
    expect(validateContactEmail('invalid-email')).toEqual(Option.none());
    expect(validateContactEmail('lin@localhost')).toEqual(Option.none());
    expect(validateContactEmail('lin @acme.example')).toEqual(Option.none());

    expect(validateContactSearch('  Lin  ')).toEqual(Option.some('Lin'));
    expect(
      validateContactSearch('x'.repeat(CONTACT_LAST_NAME_MAX_LENGTH + 1)),
    ).toEqual(Option.none());
  });

  it('classifies malformed IDs and unavailable Account filters without swallowing unrelated failures', () => {
    expect(
      isMalformedConvexIdError({
        message: 'ArgumentValidationError: Invalid ID for validator v.id',
      }),
    ).toBe(true);
    expect(
      isUnavailableAccountFilterError({
        code: 'COMPANY_NOT_FOUND',
        message: 'COMPANY_NOT_FOUND',
      }),
    ).toBe(true);
    expect(
      isUnavailableAccountFilterError({
        code: 'FORBIDDEN',
        message: 'FORBIDDEN',
      }),
    ).toBe(false);
    expect(
      isUnavailableAccountFilterError({
        code: 'INVALID_CONTACT_CURSOR',
        message: 'INVALID_CONTACT_CURSOR',
      }),
    ).toBe(false);
  });

  it('decodes Contact records, history entries, pages, and lifecycle results', () => {
    expect(decodeContactRecord(null)).toEqual(Option.some(null));
    expect(decodeContactRecord({ bad: true })).toEqual(Option.none());

    const contact = {
      _id: 'contact-1',
      workspaceId: 'ws-1',
      accountId: 'acc-1',
      accountName: 'Acme Corp',
      lastName: 'Lin',
      email: 'lin@acme.example',
      revision: 1,
      createdBy: 'member-1',
      createdByName: 'Seller A',
      createdAt: 100,
      updatedAt: 100,
      deletedAt: null,
      permissions: { canUpdate: true, canTrash: true, canRestore: false },
    };

    expect(Option.isSome(decodeContactRecord(contact))).toBe(true);
    expect(
      Option.isSome(
        decodeContactListPage({
          page: [contact],
          isDone: true,
          continueCursor: 'done',
        }),
      ),
    ).toBe(true);

    const historyPage = decodeContactHistoryPage({
      page: [
        {
          _id: 'hist-1',
          contactId: 'contact-1',
          actorId: 'member-1',
          actorName: 'Seller A',
          timestamp: 200,
          before: null,
          after: {
            account: { restricted: true },
            lastName: 'Lin',
            email: null,
            revision: 1,
            deletedAt: null,
          },
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });

    expect(Option.isSome(historyPage)).toBe(true);
    expect(
      decodeContactLifecycleResult({ revision: 2, changed: true }),
    ).toEqual(Option.some({ revision: 2, changed: true }));
  });
});
