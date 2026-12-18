import { useRefetchOnApplicationRegistrationChange } from '@/applications/hooks/useRefetchOnApplicationRegistrationChange';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { getDocumentationUrl } from '@/support/utils/getDocumentationUrl';
import { Table } from '@/ui/layout/table/components/Table';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { CommandBlock, SearchInput, Section } from 'twenty-ui/components';
import { IconArrowUpRight, IconChevronRight, IconCopy } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { useTheme } from 'twenty-ui/theme';
import {
  type ApplicationRegistrationListItemFragment,
  FindManyApplicationRegistrationsDocument,
  PermissionFlagType,
} from '~/generated-metadata/graphql';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import {
  APPLICATION_TABLE_ROW_GRID_TEMPLATE_COLUMNS,
  SettingsApplicationTableRow,
} from '~/pages/settings/applications/components/SettingsApplicationTableRow';
import { SettingsClaimApplicationSection } from '~/pages/settings/applications/components/SettingsClaimApplicationSection';

import styles from './SettingsApplicationsDeveloperTab.module.css';

export const SettingsApplicationsDeveloperTab = () => {
  const { t } = useLingui();
  const theme = useTheme();
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);

  const { copyToClipboard } = useCopyToClipboard();

  const { data, refetch } = useQuery(FindManyApplicationRegistrationsDocument);

  useRefetchOnApplicationRegistrationChange({ refetch });

  const canClaimApplications = useHasPermissionFlag(
    PermissionFlagType.APPLICATIONS,
  );

  const [myAppsSearchTerm, setMyAppsSearchTerm] = useState('');

  const registrations: ApplicationRegistrationListItemFragment[] =
    data?.findManyApplicationRegistrations ?? [];

  const createCommands = [
    // oxlint-disable-next-line lingui/no-unlocalized-strings
    'npx create-twenty-app@latest my-twenty-app',
    // oxlint-disable-next-line lingui/no-unlocalized-strings
    'cd my-twenty-app',
  ];

  const createCopyButton = (
    <Button
      onClick={() => {
        copyToClipboard(
          createCommands.join('\n'),
          t`Commands copied to clipboard`,
        );
      }}
      aria-label={t`Copy commands`}
      startIcon={<IconCopy />}
    />
  );

  const getRegistrationLink = (
    registration: ApplicationRegistrationListItemFragment,
  ) =>
    getSettingsPath(SettingsPath.ApplicationRegistrationDetail, {
      applicationRegistrationId: registration.id,
    });

  return (
    <>
      <Section.Root>
        <Section.Header
          title={t`Create an application`}
          description={t`You can either create a private app or share it to others`}
        />
        <CommandBlock commands={createCommands} button={createCopyButton} />
        <div className={styles.buttonContainer}>
          <Button
            startIcon={<IconArrowUpRight />}
            size="sm"
            onClick={() =>
              window.open(
                getDocumentationUrl({
                  locale: currentWorkspaceMember?.locale,
                  path: '/developers/extend/apps/getting-started',
                }),
                '_blank',
              )
            }
            variant="outline"
          >{t`Read documentation`}</Button>
        </div>
      </Section.Root>

      {canClaimApplications && <SettingsClaimApplicationSection />}

      {registrations.length > 0 && (
        <Section.Root>
          <Section.Header
            title={t`My apps`}
            description={t`Apps you're the developer of`}
          />
          <div className={styles.searchInputContainer}>
            <SearchInput
              placeholder={t`Search an application`}
              value={myAppsSearchTerm}
              onChange={setMyAppsSearchTerm}
            />
          </div>
          <Table>
            <TableRow
              gridTemplateColumns={APPLICATION_TABLE_ROW_GRID_TEMPLATE_COLUMNS}
            >
              <TableHeader>{t`Name`}</TableHeader>
              <TableHeader>{t`Type`}</TableHeader>
              <TableHeader>{''}</TableHeader>
              <TableHeader />
            </TableRow>
            <div className={styles.tableRowsContainer}>
              {registrations.map((registration) => {
                return (
                  <SettingsApplicationTableRow
                    key={registration.id}
                    application={registration}
                    sourceType={registration.sourceType}
                    action={
                      <IconChevronRight
                        size={theme.icon.size.md}
                        stroke={theme.icon.stroke.sm}
                        color={theme.font.color.light}
                      />
                    }
                    link={getRegistrationLink(registration)}
                  />
                );
              })}
            </div>
          </Table>
        </Section.Root>
      )}
    </>
  );
};
