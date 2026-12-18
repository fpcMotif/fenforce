import { type ReactNode, useState } from 'react';

import { IconChevronDown, IconChevronUp } from 'twenty-ui/icon';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';

import styles from './SettingsAdminChatCollapsibleSection.module.css';

type SettingsAdminChatCollapsibleSectionProps = {
  label: string;
  defaultExpanded?: boolean;
  children: ReactNode;
};

export const SettingsAdminChatCollapsibleSection = ({
  label,
  defaultExpanded = false,
  children,
}: SettingsAdminChatCollapsibleSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className={styles.container}>
      <button
        className={styles.toggleButton}
        aria-expanded={isExpanded}
        onClick={() =>
          setIsExpanded((previousIsExpanded) => !previousIsExpanded)
        }
      >
        {label}
        {isExpanded ? (
          <IconChevronUp size={14} />
        ) : (
          <IconChevronDown size={14} />
        )}
      </button>
      <AnimatedExpandableContainer isExpanded={isExpanded} mode="fit-content">
        {children}
      </AnimatedExpandableContainer>
    </div>
  );
};
