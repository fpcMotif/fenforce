import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  decodeAccountHistoryPage,
  decodeAccountLifecycleResult,
  decodeAccountListPage,
  decodeAccountRecord,
  decodeEligibleOwnerListPage,
  isAccountIndustry,
  isUnavailableOwnerFilterError,
  toSafeDomainHref,
  validateAccountDomain,
  validateAccountName,
  validateSelectedAccount,
} from './account.ts';

describe('Account domain', () => {
  it('validates account names within bounds and trims whitespace', () => {
    expect(validateAccountName('  Acme Corp  ')).toEqual(
      Option.some('Acme Corp'),
    );
    expect(validateAccountName('   ')).toEqual(Option.none());
    expect(validateAccountName('a'.repeat(ACCOUNT_NAME_MAX_LENGTH))).toEqual(
      Option.some('a'.repeat(ACCOUNT_NAME_MAX_LENGTH)),
    );
    expect(
      validateAccountName('a'.repeat(ACCOUNT_NAME_MAX_LENGTH + 1)),
    ).toEqual(Option.none());
  });

  it('normalizes valid domains and rejects IPv4, numeric, and malformed hosts', () => {
    expect(validateAccountDomain('')).toEqual(Option.some(''));
    expect(validateAccountDomain('   ')).toEqual(Option.some(''));
    expect(validateAccountDomain('https://www.Example.COM/path?x=1')).toEqual(
      Option.some('example.com'),
    );
    expect(validateAccountDomain('192.168.1.1')).toEqual(Option.none());
    expect(validateAccountDomain('12345')).toEqual(Option.none());
    expect(validateAccountDomain('not a domain')).toEqual(Option.none());

    expect(toSafeDomainHref('example.com')).toBe('https://example.com/');
    expect(toSafeDomainHref('https://acme.example.com/path')).toBe(
      'https://acme.example.com/path',
    );
    expect(toSafeDomainHref('')).toBeNull();
    expect(toSafeDomainHref('ftp://files.example.com')).toBeNull();
  });

  it('identifies industry options and validates selected account pickers', () => {
    expect(isAccountIndustry('services')).toBe(true);
    expect(isAccountIndustry('manufacturing')).toBe(true);
    expect(isAccountIndustry('retail')).toBe(false);

    expect(validateSelectedAccount(null, false)).toBe(true);
    expect(validateSelectedAccount(null, true)).toBe(false);
    expect(
      validateSelectedAccount(
        { accountId: 'acc-1', accountName: 'Acme' },
        true,
      ),
    ).toBe(true);
    expect(
      validateSelectedAccount({ accountId: '', accountName: null }, true),
    ).toBe(false);
  });

  it('classifies unavailable owner filter errors without catching unrelated backend failures', () => {
    expect(
      isUnavailableOwnerFilterError({
        code: 'FORBIDDEN',
        message: 'FORBIDDEN',
      }),
    ).toBe(true);
    expect(
      isUnavailableOwnerFilterError({
        message:
          '[CONVEX Q(workspaceCompanies:list)] ArgumentValidationError: Path: .filters.ownerId',
      }),
    ).toBe(true);
    expect(
      isUnavailableOwnerFilterError({
        code: 'ACCOUNT_QUERY_INDEX_NOT_READY',
        message: 'ACCOUNT_QUERY_INDEX_NOT_READY',
      }),
    ).toBe(false);
  });

  it('decodes paginated account pages and eligible owners at the Convex boundary', () => {
    const rawPage = {
      page: [
        {
          _id: 'comp-1',
          _creationTime: 100,
          workspaceId: 'ws-1',
          revision: 1,
          name: 'Acme',
          industry: 'services',
          domainName: {
            primaryLinkUrl: 'https://acme.com',
            primaryLinkLabel: 'acme.com',
            secondaryLinks: [],
          },
          accountOwnerId: 'owner-1',
          accountOwnerName: 'Olivia Owner',
          createdBy: 'owner-1',
          createdByName: 'Olivia Owner',
          updatedBy: 'owner-1',
          createdAt: 100,
          updatedAt: 100,
          deletedAt: null,
          permissions: {
            canUpdate: true,
            canReassign: true,
            canTrash: true,
          },
        },
      ],
      isDone: false,
      continueCursor: 'cursor-2',
      scannedCount: 1,
    };

    const decoded = decodeAccountListPage(rawPage);

    expect(Option.isSome(decoded)).toBe(true);

    if (Option.isSome(decoded)) {
      expect(decoded.value.items).toHaveLength(1);
      expect(decoded.value.isDone).toBe(false);
      expect(decoded.value.continueCursor).toBe('cursor-2');
      expect(decoded.value.items[0]?.name).toBe('Acme');
    }

    expect(decodeAccountListPage(null)).toEqual(Option.none());

    const owners = decodeEligibleOwnerListPage({
      page: [{ memberId: 'owner-1', displayName: 'Olivia Owner' }],
      isDone: true,
      continueCursor: 'done',
    });

    expect(owners).toEqual(
      Option.some({
        items: [{ memberId: 'owner-1', displayName: 'Olivia Owner' }],
        isDone: true,
        continueCursor: 'done',
      }),
    );

    expect(decodeAccountRecord(null)).toEqual(Option.some(null));
    expect(decodeAccountRecord(undefined)).toEqual(Option.none());
    expect(Option.isSome(decodeAccountRecord(rawPage.page[0]))).toBe(true);

    expect(
      decodeAccountLifecycleResult({ revision: 3, changed: true }),
    ).toEqual(Option.some({ revision: 3, changed: true }));

    const historyPage = decodeAccountHistoryPage({
      page: [
        {
          _id: 'audit-1',
          actorId: 'member-1',
          actorName: 'Jane Seller',
          beforeOwnerName: null,
          afterOwnerName: 'Jane Seller',
          timestamp: 10,
          before: null,
          after: {
            name: 'Acme',
            industry: 'services',
            accountOwnerId: 'member-1',
            domainName: {
              primaryLinkLabel: 'acme.com',
              primaryLinkUrl: 'https://acme.com',
              secondaryLinks: [],
            },
            revision: 1,
            deletedAt: null,
          },
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });

    expect(Option.isSome(historyPage)).toBe(true);
  });
});
