import { Table } from '@/ui/layout/table/components/Table';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { t } from '@lingui/core/macro';
import { IconButton } from 'twenty-ui/components';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { IconX } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsApplicationRegistrationRedirectURIsTable.module.css';

type SettingsApplicationRegistrationRedirectURIsTableProps = {
  redirectUris: string[];
  updateRedirectUris: (redirectUris: string[]) => void;
};

export const SettingsApplicationRegistrationRedirectURIsTable = ({
  redirectUris,
  updateRedirectUris,
}: SettingsApplicationRegistrationRedirectURIsTableProps) => {
  return (
    <>
      {redirectUris.length > 0 && (
        <div className={styles.tableContainer}>
          <Table>
            <TableRow
              gridAutoColumns="1fr 20px"
              mobileGridAutoColumns="1fr 20px"
            >
              <TableHeader>{t`URI`}</TableHeader>
              <TableHeader></TableHeader>
            </TableRow>
            <div className={styles.tableBodyContainer}>
              <TableBody>
                {redirectUris.map((redirectUri) => (
                  <TableRow
                    key={redirectUri}
                    gridAutoColumns="1fr 20px"
                    mobileGridAutoColumns="1fr 20px"
                  >
                    <TableCell color={themeCssVariables.font.color.primary}>
                      <OverflowingTextWithTooltip text={redirectUri} />
                    </TableCell>

                    <TableCell align="right">
                      <IconButton
                        aria-label={t`Remove redirect URI`}
                        onClick={() => {
                          updateRedirectUris(
                            redirectUris.filter((uri) => uri !== redirectUri),
                          );
                        }}
                        variant="ghost"
                        size="sm"
                      >
                        <IconX />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </div>
          </Table>
        </div>
      )}
    </>
  );
};
