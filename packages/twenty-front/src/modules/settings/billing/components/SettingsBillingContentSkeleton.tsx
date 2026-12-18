import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';

import styles from './SettingsBillingContentSkeleton.module.css';

export const SettingsBillingContentSkeleton = () => (
  <SettingsPageContainer>
    <div className={styles.billingContentSkeleton} />
  </SettingsPageContainer>
);
