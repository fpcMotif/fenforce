/* @license Enterprise */

import { SettingsSecuritySsoRowDropdownMenu } from '@/settings/security/components/sso/SettingsSecuritySsoRowDropdownMenu';
import { type SsoIdentityProvider } from '@/settings/security/types/SsoIdentityProvider';
import { getColorBySsoIdentityProviderStatus } from '@/settings/security/utils/getColorBySsoIdentityProviderStatus';
import { Status } from 'twenty-ui/primitives/data-display';

import styles from './SettingsSsoIdentityProviderRowRightContainer.module.css';

export const SettingsSsoIdentityProviderRowRightContainer = ({
  ssoIdp,
}: {
  ssoIdp: Omit<SsoIdentityProvider, '__typename'>;
}) => {
  return (
    <div className={styles.rowRightContainer}>
      <Status
        color={getColorBySsoIdentityProviderStatus[ssoIdp.status]}
        weight="medium"
      >
        {ssoIdp.status}
      </Status>
      <SettingsSecuritySsoRowDropdownMenu ssoIdp={ssoIdp} />
    </div>
  );
};
