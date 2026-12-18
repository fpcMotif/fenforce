import { TableCell } from '@/ui/layout/table/components/TableCell';
import { clsx } from 'clsx';
import React, { type ComponentPropsWithoutRef } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsObjectItemTableRowStyledComponents.module.css';

export const SETTINGS_OBJECT_TABLE_COLUMN_WIDTH = '98.7px';

export const SETTINGS_OBJECT_TABLE_ROW_GRID_TEMPLATE_COLUMNS = `minmax(180px, 1fr) 140px 80px 100px 36px`;

export const SETTINGS_OBJECT_TABLE_ROW_MOBILE_MIN_WIDTH = '520px';

type StyledStickyFirstCellProps = ComponentPropsWithoutRef<'div'>;
export const StyledStickyFirstCell = ({
  className,
  ...props
}: StyledStickyFirstCellProps) => (
  <div
    className={clsx(styles.stickyFirstCell, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledNameTableCellProps = React.ComponentProps<typeof TableCell>;
export const StyledNameTableCell = (props: StyledNameTableCellProps) => (
  <TableCell
    color={themeCssVariables.font.color.primary}
    gap={themeCssVariables.spacing[2]}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledActionTableCellProps = React.ComponentProps<typeof TableCell>;
export const StyledActionTableCell = (props: StyledActionTableCellProps) => (
  <TableCell
    align="center"
    padding={`0 ${themeCssVariables.spacing[1]} 0 ${themeCssVariables.spacing[2]}`}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
