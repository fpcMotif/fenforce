import { t } from '@lingui/core/macro';
import { type ReactNode } from 'react';
import { LightIconButton } from 'twenty-ui/components';
import { IconChevronLeft } from 'twenty-ui/icon';

import styles from './SettingsWizardStepBar.module.css';

type SettingsWizardStepBarProps = {
  label: ReactNode;
  onBack?: () => void;
  trailing?: ReactNode;
};

export const SettingsWizardStepBar = ({
  label,
  onBack,
  trailing,
}: SettingsWizardStepBarProps) => (
  <div className={styles.stepBar}>
    <div className={styles.left}>
      {onBack && (
        <LightIconButton
          size="sm"
          emphasis="subtle"
          onClick={onBack}
          aria-label={t`Previous`}
        >
          <IconChevronLeft />
        </LightIconButton>
      )}
    </div>
    <div className={styles.label}>{label}</div>
    <div className={styles.right}>{trailing}</div>
  </div>
);
