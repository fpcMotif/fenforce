import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { TableSection } from '@/ui/layout/table/components/TableSection';
import { t } from '@lingui/core/macro';
import { type ReactNode } from 'react';
import { Section } from 'twenty-ui/components';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsApplicationFrontComponentSettingsTab.module.css';

type SettingsApplicationFrontComponentSettingsTabProps = {
  description?: string | null;
  componentName: string;
  universalIdentifier?: string | null;
  builtComponentChecksum: string;
  isHeadless: boolean;
  usesSdkClient: boolean;
  createdAt: string;
  updatedAt: string;
};

const formatDateTime = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString();
};

const GRID_TEMPLATE = '220px 1fr';

export const SettingsApplicationFrontComponentSettingsTab = ({
  description,
  componentName,
  universalIdentifier,
  builtComponentChecksum,
  isHeadless,
  usesSdkClient,
  createdAt,
  updatedAt,
}: SettingsApplicationFrontComponentSettingsTabProps) => {
  const trimmedDescription = description?.trim();

  const detailRows: { key: string; label: string; value: ReactNode }[] = [
    {
      key: 'componentName',
      label: t`Component name`,
      value: <span className={styles.monoText}>{componentName}</span>,
    },
    {
      key: 'universalIdentifier',
      label: t`Universal identifier`,
      value: (
        <span className={styles.monoText}>
          {universalIdentifier ?? t`Not set`}
        </span>
      ),
    },
    {
      key: 'isHeadless',
      label: t`Headless`,
      value: isHeadless ? t`Yes` : t`No`,
    },
    {
      key: 'usesSdkClient',
      label: t`Uses SDK client`,
      value: usesSdkClient ? t`Yes` : t`No`,
    },
    {
      key: 'builtComponentChecksum',
      label: t`Build checksum`,
      value: <span className={styles.monoText}>{builtComponentChecksum}</span>,
    },
    {
      key: 'createdAt',
      label: t`Created`,
      value: formatDateTime(createdAt),
    },
    {
      key: 'updatedAt',
      label: t`Updated`,
      value: formatDateTime(updatedAt),
    },
  ];

  return (
    <>
      {trimmedDescription !== undefined && trimmedDescription.length > 0 && (
        <Section.Root>
          <Section.Header
            title={t`About`}
            description={t`Description provided by the application`}
          />
          <div className={styles.description}>{trimmedDescription}</div>
        </Section.Root>
      )}
      <Section.Root>
        <Section.Header
          title={t`Details`}
          description={t`Build and runtime metadata for this component`}
        />
        <Table>
          <TableRow gridTemplateColumns={GRID_TEMPLATE}>
            <TableHeader>{t`Property`}</TableHeader>
            <TableHeader>{t`Value`}</TableHeader>
          </TableRow>
          <TableSection title={t`Front component`}>
            {detailRows.map((row) => (
              <TableRow key={row.key} gridTemplateColumns={GRID_TEMPLATE}>
                <TableCell color={themeCssVariables.font.color.secondary}>
                  {row.label}
                </TableCell>
                <TableCell minWidth="0" overflow="hidden">
                  {row.value}
                </TableCell>
              </TableRow>
            ))}
          </TableSection>
        </Table>
      </Section.Root>
    </>
  );
};
