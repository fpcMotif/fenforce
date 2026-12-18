import { act, renderHook } from '@testing-library/react';
import { type ReactNode } from 'react';
import { vi } from 'vite-plus/test';

import { useCreateOneRecord } from '@/object-record/hooks/useCreateOneRecord';
import { useFindManyRecords } from '@/object-record/hooks/useFindManyRecords';
import {
  type ConvexCompanyRecord,
  ConvexDataPortProvider,
} from '~/pages/convex-preview/adapters/ConvexDataPortProvider';

const mockLoadMore = vi.fn();
const mockCreateCompanyMutation = vi.fn();

vi.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signOut: vi.fn() }),
}));

vi.mock('@convex-dev/react-query', () => ({
  useConvexPaginatedQuery: () => ({
    status: 'CanLoadMore',
    loadMore: mockLoadMore,
    results: [
      {
        _id: 'company-1',
        name: 'Acme Corp',
        domainName: {
          primaryLinkLabel: 'acme.com',
          primaryLinkUrl: 'https://acme.com',
        },
        accountOwnerId: null,
        accountOwnerName: null,
        createdByName: 'Ada',
        createdAt: 1700000000000,
      },
    ],
  }),
}));

vi.mock('convex/react', () => ({
  useMutation: () => mockCreateCompanyMutation,
}));

describe('ConvexDataPortProvider integration with object-record hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ConvexDataPortProvider workspaceId={'workspace-1' as never}>
      {children}
    </ConvexDataPortProvider>
  );

  it('delegates useFindManyRecords to Convex paginated queries', async () => {
    const { result } = renderHook(
      () =>
        useFindManyRecords<ConvexCompanyRecord>({
          objectNameSingular: 'company',
          limit: 25,
        }),
      { wrapper },
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.records).toHaveLength(1);
    expect(result.current.records[0]?.id).toBe('company-1');
    expect(result.current.records[0]?.name).toBe('Acme Corp');
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchMoreRecords();
    });

    expect(mockLoadMore).toHaveBeenCalledWith(25);
  });

  it('delegates useCreateOneRecord to Convex workspaceCompanies.create mutation', async () => {
    mockCreateCompanyMutation.mockResolvedValue('company-2');

    const { result } = renderHook(
      () =>
        useCreateOneRecord<ConvexCompanyRecord>({
          objectNameSingular: 'company',
        }),
      { wrapper },
    );

    let createdRecord: ConvexCompanyRecord | undefined;

    await act(async () => {
      createdRecord = await result.current.createOneRecord({
        name: 'Globex',
        domainName: {
          primaryLinkLabel: 'globex.com',
          primaryLinkUrl: 'https://globex.com',
        },
        accountOwnerId: null,
      });
    });

    expect(mockCreateCompanyMutation).toHaveBeenCalledWith({
      workspaceId: 'workspace-1',
      name: 'Globex',
      domainName: 'globex.com',
      accountOwnerId: null,
    });
    expect(createdRecord?.id).toBe('company-2');
    expect(createdRecord?._id).toBe('company-2');
  });
});
