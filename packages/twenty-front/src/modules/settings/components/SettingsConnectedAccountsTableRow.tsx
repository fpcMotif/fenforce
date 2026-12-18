import { type ConnectedAccount } from '@/accounts/types/ConnectedAccount';
import { SettingsAccountsConnectedAccountsRowRightContainer } from '@/settings/accounts/components/SettingsAccountsConnectedAccountsRowRightContainer';
import { SettingsConnectedAccountIcon } from '@/settings/accounts/components/SettingsConnectedAccountIcon';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsConnectedAccountsTableRow.module.css';

type SettingsConnectedAccountsTableRowProps = {
  account: ConnectedAccount;
};

export const SettingsConnectedAccountsTableRow = ({
  account,
}: SettingsConnectedAccountsTableRowProps) => {
  const theme = useTheme();
  const IconComponent = SettingsConnectedAccountIcon({ account });

  return (
    <div className={styles.tableRowContainer}>
      <TableRow key={account.id} gridTemplateColumns="minmax(0, 1fr) auto">
        <TableCell>
          <div className={styles.nameCell}>
            <IconComponent
              size={theme.icon.size.md}
              stroke={theme.icon.stroke.sm}
            />
            {account.handle}
          </div>
        </TableCell>
        <TableCell align="right">
          <SettingsAccountsConnectedAccountsRowRightContainer
            account={account}
          />
        </TableCell>
      </TableRow>
    </div>
  );
};
