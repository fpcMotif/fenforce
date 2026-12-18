import { type BlocklistItem } from '@/accounts/types/BlocklistItem';
import { SettingsAccountsBlocklistTableRow } from '@/settings/accounts/components/SettingsAccountsBlocklistTableRow';
import { Table } from '@/ui/layout/table/components/Table';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { t } from '@lingui/core/macro';

import styles from './SettingsAccountsBlocklistTable.module.css';

type SettingsAccountsBlocklistTableProps = {
  blocklist: BlocklistItem[];
  handleBlockedEmailRemove: (id: string) => void;
};

export const SettingsAccountsBlocklistTable = ({
  blocklist,
  handleBlockedEmailRemove,
}: SettingsAccountsBlocklistTableProps) => {
  return (
    <>
      {blocklist.length > 0 && (
        <div className={styles.tableContainer}>
          <Table>
            <TableRow
              gridAutoColumns="200px 1fr 20px"
              mobileGridAutoColumns="120px 1fr 20px"
            >
              <TableHeader>{t`Email/Domain`}</TableHeader>
              <TableHeader>{t`Added to blocklist`}</TableHeader>
              <TableHeader></TableHeader>
            </TableRow>
            <div className={styles.tableBodyContainer}>
              <TableBody>
                {blocklist.map((blocklistItem) => (
                  <SettingsAccountsBlocklistTableRow
                    key={blocklistItem.id}
                    blocklistItem={blocklistItem}
                    onRemove={handleBlockedEmailRemove}
                  />
                ))}
              </TableBody>
            </div>
          </Table>
        </div>
      )}
    </>
  );
};
