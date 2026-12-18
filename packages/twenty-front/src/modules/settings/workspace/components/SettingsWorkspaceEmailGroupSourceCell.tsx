import { type MessageChannel } from '@/accounts/types/MessageChannel';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';

import styles from './SettingsWorkspaceEmailGroupSourceCell.module.css';

type SettingsWorkspaceEmailGroupSourceCellProps = {
  item: MessageChannel;
};

export const SettingsWorkspaceEmailGroupSourceCell = ({
  item,
}: SettingsWorkspaceEmailGroupSourceCellProps) => {
  const sourceHandle = item.connectedAccount?.handle;

  return (
    <div className={styles.nameCell}>
      <OverflowingTextWithTooltip text={sourceHandle ?? '—'} />
    </div>
  );
};
