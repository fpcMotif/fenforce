import { type ConfigVariableSourceFilter } from '@/settings/admin-panel/config-variables/types/ConfigVariableSourceFilter';
import { SortOrFilterChip } from '@/views/components/SortOrFilterChip';

import styles from './ConfigVariableFilterContainer.module.css';

type ConfigVariableFilterContainerProps = {
  children: React.ReactNode;
  activeChips: {
    label: string;
    onRemove: () => void;
    source?: ConfigVariableSourceFilter;
    variant?: 'default' | 'danger';
  }[];
};

export const ConfigVariableFilterContainer = ({
  children,
  activeChips,
}: ConfigVariableFilterContainerProps) => {
  return (
    <div>
      {children}
      {activeChips.length > 0 && (
        <div className={styles.chipContainer}>
          {activeChips.map((chip) => (
            <SortOrFilterChip
              key={chip.label + chip.source}
              labelKey={chip.label}
              onRemove={chip.onRemove}
              labelValue={chip.source ?? ''}
              variant={chip.variant}
              type="filter"
            />
          ))}
        </div>
      )}
    </div>
  );
};
