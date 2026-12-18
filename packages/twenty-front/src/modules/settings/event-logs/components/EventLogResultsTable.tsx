import { SettingsEmptyPlaceholder } from '@/settings/components/SettingsEmptyPlaceholder';
import { Trans, useLingui } from '@lingui/react/macro';
import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { useInView } from 'react-intersection-observer';
import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';

import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { ScrollWrapper } from '@/ui/utilities/scroll/components/ScrollWrapper';
import { useScrollWrapperHTMLElement } from '@/ui/utilities/scroll/hooks/useScrollWrapperHTMLElement';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

import {
  type EventLogRecord,
  type EventLogTable,
} from '~/generated-metadata/graphql';

import {
  type ColumnConfig,
  getColumnsForEventLogTable,
} from '@/settings/event-logs/utils/getColumnsForEventLogTable';
import { clsx } from 'clsx';

import styles from './EventLogResultsTable.module.css';

type EventLogResultsTableProps = {
  records: EventLogRecord[];
  loading: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
  selectedTable: EventLogTable;
};
type StyledScrollWrapperContainerProps = ComponentProps<'div'>;
const StyledScrollWrapperContainer = ({
  className,
  ...props
}: StyledScrollWrapperContainerProps) => (
  <div
    className={clsx(styles.scrollWrapperContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTableContainerProps = ComponentProps<'div'>;
const StyledTableContainer = ({
  className,
  ...props
}: StyledTableContainerProps) => (
  <div
    className={clsx(styles.tableContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledResizableHeaderContainerProps = ComponentProps<'div'> & {
  isResizing?: boolean;
};
const StyledResizableHeaderContainer = ({
  className,
  style,
  isResizing,
  ...props
}: StyledResizableHeaderContainerProps) => (
  <div
    className={clsx(styles.resizableHeaderContainer, className)}
    style={
      {
        ...style,
        '--resizable-header-container-1': (({ isResizing }) =>
          isResizing ? 'none' : 'auto')({ isResizing, ...props } as {
          isResizing?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledResizeHandleProps = ComponentProps<'div'> & { isResizing: boolean };
const StyledResizeHandle = ({
  className,
  style,
  isResizing,
  ...props
}: StyledResizeHandleProps) => (
  <div
    className={clsx(styles.resizeHandle, className)}
    style={
      {
        ...style,
        '--resize-handle-1': (({ isResizing }) =>
          isResizing ? themeCssVariables.color.blue : 'transparent')({
          isResizing,
          ...props,
        } as { isResizing: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLoadingMoreProps = ComponentProps<'div'>;
const StyledLoadingMore = ({ className, ...props }: StyledLoadingMoreProps) => (
  <div
    className={clsx(styles.loadingMore, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledIntersectionObserverProps = ComponentProps<'div'>;
const StyledIntersectionObserver = ({
  className,
  ...props
}: StyledIntersectionObserverProps) => (
  <div
    className={clsx(styles.intersectionObserver, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const EVENT_LOG_SCROLL_WRAPPER_INSTANCE_ID = 'event-log-results-table';

const buildGridTemplateColumns = (
  columns: ColumnConfig[],
  widths: Record<string, number>,
): string => {
  return columns
    .map((col, index) => {
      const isLastColumn = index === columns.length - 1;
      const width = widths[col.id] ?? col.defaultWidth;

      // oxlint-disable-next-line lingui/no-unlocalized-strings
      return isLastColumn ? `minmax(${width}px, 1fr)` : `${width}px`;
    })
    .join(' ');
};

export const EventLogResultsTable = ({
  records,
  loading,
  hasNextPage,
  onLoadMore,
  selectedTable,
}: EventLogResultsTableProps) => {
  const theme = useTheme();
  const { t } = useLingui();

  const baseColumns = getColumnsForEventLogTable(selectedTable);

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(baseColumns.map((col) => [col.id, col.defaultWidth])),
  );

  const [resizingColumn, setResizingColumn] = useState<string | null>(null);

  useEffect(() => {
    setColumnWidths(
      Object.fromEntries(baseColumns.map((col) => [col.id, col.defaultWidth])),
    );
  }, [selectedTable, baseColumns]);

  const handleResizeStart = useCallback(
    (columnId: string, event: React.PointerEvent) => {
      event.preventDefault();
      setResizingColumn(columnId);
      const startX = event.clientX;
      const column = baseColumns.find((col) => col.id === columnId);
      const startWidth = columnWidths[columnId] ?? column?.defaultWidth ?? 100;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX;
        const newWidth = Math.max(column?.minWidth ?? 50, startWidth + delta);

        setColumnWidths((prev) => ({ ...prev, [columnId]: newWidth }));
      };

      const handlePointerUp = () => {
        setResizingColumn(null);
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
      };

      document.addEventListener('pointermove', handlePointerMove);
      document.addEventListener('pointerup', handlePointerUp);
    },
    [columnWidths, baseColumns],
  );

  const gridTemplateColumns = buildGridTemplateColumns(
    baseColumns,
    columnWidths,
  );

  const { scrollWrapperHTMLElement } = useScrollWrapperHTMLElement(
    EVENT_LOG_SCROLL_WRAPPER_INSTANCE_ID,
  );

  const [shouldFetchMore, setShouldFetchMore] = useState(false);

  const { ref: fetchMoreRef, inView } = useInView({
    root: scrollWrapperHTMLElement,
    rootMargin: '400px',
  });

  useEffect(() => {
    if (inView && hasNextPage && !loading && !shouldFetchMore) {
      setShouldFetchMore(true);
      onLoadMore();
    }
  }, [inView, hasNextPage, loading, shouldFetchMore, onLoadMore]);

  useEffect(() => {
    if (!loading) {
      setShouldFetchMore(false);
    }
  }, [loading]);

  const isInitialLoading = loading && records.length === 0;

  if (isInitialLoading) {
    return (
      <StyledScrollWrapperContainer>
        <ScrollWrapper
          componentInstanceId={EVENT_LOG_SCROLL_WRAPPER_INSTANCE_ID}
        >
          <StyledTableContainer>
            <Table>
              <TableRow gridTemplateColumns={gridTemplateColumns}>
                {baseColumns.map((column) => (
                  <TableHeader key={column.id}>{t(column.label)}</TableHeader>
                ))}
              </TableRow>
              <TableRow gridTemplateColumns={gridTemplateColumns}>
                {baseColumns.map((column, index) => (
                  <TableCell key={column.id}>
                    {index === 0 && (
                      <SkeletonTheme
                        baseColor={theme.background.tertiary}
                        highlightColor={theme.background.transparent.lighter}
                        borderRadius={4}
                      >
                        <Skeleton width={120} height={16} />
                      </SkeletonTheme>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </Table>
          </StyledTableContainer>
        </ScrollWrapper>
      </StyledScrollWrapperContainer>
    );
  }

  if (!loading && records.length === 0) {
    return (
      <SettingsEmptyPlaceholder>
        <Trans>No event logs found</Trans>
      </SettingsEmptyPlaceholder>
    );
  }

  return (
    <StyledScrollWrapperContainer>
      <ScrollWrapper componentInstanceId={EVENT_LOG_SCROLL_WRAPPER_INSTANCE_ID}>
        <StyledTableContainer>
          <Table>
            <TableRow gridTemplateColumns={gridTemplateColumns}>
              {baseColumns.map((column) => (
                <StyledResizableHeaderContainer
                  key={column.id}
                  isResizing={resizingColumn === column.id}
                >
                  <TableHeader>{t(column.label)}</TableHeader>
                  <StyledResizeHandle
                    isResizing={resizingColumn === column.id}
                    onPointerDown={(event) =>
                      handleResizeStart(column.id, event)
                    }
                  />
                </StyledResizableHeaderContainer>
              ))}
            </TableRow>
            {records.map((record) => (
              <TableRow
                key={`${record.timestamp}-${record.event}`}
                gridTemplateColumns={gridTemplateColumns}
              >
                {baseColumns.map((column) => (
                  <TableCell
                    key={column.id}
                    overflow="hidden"
                    textOverflow="ellipsis"
                    whiteSpace="nowrap"
                  >
                    {column.renderCell(record)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </Table>
        </StyledTableContainer>
        <StyledIntersectionObserver ref={fetchMoreRef} />
        {loading && records.length > 0 && (
          <StyledLoadingMore>
            <Trans>Loading more...</Trans>
          </StyledLoadingMore>
        )}
      </ScrollWrapper>
    </StyledScrollWrapperContainer>
  );
};
