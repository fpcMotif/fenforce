import { t } from '@lingui/core/macro';
import { useRef, useState } from 'react';

import { JsonDisplay } from '@/ui/field/display/components/JsonDisplay/JsonDisplay';
import { ExpandedFieldDisplay } from '@/ui/layout/expandable-list/components/ExpandedFieldDisplay';
import { isDefined } from 'twenty-shared/utils';
import { JsonTree } from 'twenty-ui/components';
import { type JsonValue } from 'type-fest';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './EventLogJsonCell.module.css';

type EventLogJsonCellProps = {
  value: Record<string, unknown> | null | undefined;
};

export const EventLogJsonCell = ({ value }: EventLogJsonCellProps) => {
  const { copyToClipboard } = useCopyToClipboard();
  const [isExpanded, setIsExpanded] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  if (!isDefined(value) || Object.keys(value).length === 0) {
    return <span className={styles.emptyCell}>-</span>;
  }

  const handleClick = () => {
    setIsExpanded(true);
  };

  const handleClickOutside = () => {
    setIsExpanded(false);
  };

  return (
    <>
      <div
        className={styles.jsonContainer}
        ref={anchorRef}
        onClick={handleClick}
      >
        <JsonDisplay text={JSON.stringify(value)} />
      </div>
      {isExpanded && (
        <ExpandedFieldDisplay
          anchorElement={anchorRef.current ?? undefined}
          onClickOutside={handleClickOutside}
        >
          <JsonTree
            value={value as JsonValue}
            emptyArrayLabel={t`Empty Array`}
            emptyObjectLabel={t`Empty Object`}
            emptyStringLabel={t`[empty string]`}
            arrowButtonCollapsedLabel={t`Expand`}
            arrowButtonExpandedLabel={t`Collapse`}
            onNodeValueClick={copyToClipboard}
          />
        </ExpandedFieldDisplay>
      )}
    </>
  );
};
