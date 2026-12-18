import { useApolloAdminClient } from '@/settings/admin-panel/apollo/hooks/useApolloAdminClient';
import { SettingsSectionSkeletonLoader } from '@/settings/components/SettingsSectionSkeletonLoader';
import { Table } from '@/ui/layout/table/components/Table';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useQuery } from '@apollo/client/react';
import { t } from '@lingui/core/macro';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { IconChevronRight } from 'twenty-ui/icon';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import { GetServerAdminsDocument } from '~/generated-admin/graphql';

import styles from './SettingsAdminServerAdmins.module.css';

const SERVER_ADMINS_GRID_TEMPLATE_COLUMNS = '1fr 2fr 1fr 36px';

export const SettingsAdminServerAdmins = () => {
  const theme = useTheme();
  const apolloAdminClient = useApolloAdminClient();

  const { data, loading, error } = useQuery(GetServerAdminsDocument, {
    client: apolloAdminClient,
  });

  const serverAdmins = data?.getServerAdmins ?? [];

  return (
    <Section.Root>
      <Section.Header
        title={t`Administrators`}
        description={t`Users with server-level access. Open a user to grant or revoke access; use the search below to find anyone.`}
      />
      {loading ? (
        <SettingsSectionSkeletonLoader />
      ) : error ? (
        <div
          className={styles.emptyState}
        >{t`Failed to load server administrators.`}</div>
      ) : serverAdmins.length === 0 ? (
        <div
          className={styles.emptyState}
        >{t`No server administrators found.`}</div>
      ) : (
        <Table>
          <TableRow gridTemplateColumns={SERVER_ADMINS_GRID_TEMPLATE_COLUMNS}>
            <TableHeader>{t`Administrator`}</TableHeader>
            <TableHeader>{t`Admin panel`}</TableHeader>
            <TableHeader>{t`Impersonation`}</TableHeader>
            <TableHeader />
          </TableRow>
          <TableBody>
            {serverAdmins.map((admin) => {
              const adminLabel =
                `${admin.firstName || ''} ${admin.lastName || ''}`.trim() ||
                admin.email;

              return (
                <TableRow
                  key={admin.id}
                  gridTemplateColumns={SERVER_ADMINS_GRID_TEMPLATE_COLUMNS}
                  to={getSettingsPath(SettingsPath.AdminPanelUserDetail, {
                    userId: admin.id,
                  })}
                >
                  <TableCell
                    color={themeCssVariables.font.color.primary}
                    overflow="hidden"
                  >
                    <OverflowingTextWithTooltip text={adminLabel} />
                  </TableCell>
                  <TableCell>
                    {admin.canAccessFullAdminPanel ? t`Yes` : '—'}
                  </TableCell>
                  <TableCell>{admin.canImpersonate ? t`Yes` : '—'}</TableCell>
                  <TableCell align="center">
                    <IconChevronRight
                      size={theme.icon.size.md}
                      stroke={theme.icon.stroke.sm}
                      color={theme.font.color.tertiary}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Section.Root>
  );
};
