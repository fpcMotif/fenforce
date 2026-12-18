/* @license Enterprise */

import { ToastOnQueryErrorEffect } from '@/apollo/components/ToastOnQueryErrorEffect';
import { Link } from 'react-router-dom';

import { SettingsPath } from 'twenty-shared/types';

import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { SettingsCard } from '@/settings/components/SettingsCard';
import { SettingsSsoIdentitiesProvidersListCardWrapper } from '@/settings/security/components/sso/SettingsSsoIdentitiesProvidersListCardWrapper';
import { ssoIdentitiesProvidersState } from '@/settings/security/states/ssoIdentitiesProvidersState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, type ComponentProps, type CSSProperties } from 'react';
import { getSettingsPath } from 'twenty-shared/utils';
import { IconKey } from 'twenty-ui/icon';
import { GetSsoIdentityProvidersDocument } from '~/generated-metadata/graphql';
import { clsx } from 'clsx';

import styles from './SettingsSsoIdentitiesProvidersListCard.module.css';
const StyledLinkContainer = ({
  className,
  style,
  isDisabled,
  ...props
}: ComponentProps<'div'> & { isDisabled: boolean }) => (
  <div
    className={clsx(styles.linkContainer, className)}
    style={
      {
        ...style,
        '--link-container-1': (({ isDisabled }) =>
          isDisabled ? 'none' : 'auto')({ isDisabled, ...props } as {
          isDisabled: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsSsoIdentitiesProvidersListCard = () => {
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);

  const { t } = useLingui();

  const [ssoIdentitiesProviders, setSsoIdentitiesProviders] = useAtomState(
    ssoIdentitiesProvidersState,
  );

  const {
    loading,
    data: ssoData,
    error: ssoError,
  } = useQuery(GetSsoIdentityProvidersDocument, {
    fetchPolicy: 'network-only',
    skip: currentWorkspace?.hasValidEnterpriseValidityToken !== true,
  });

  useEffect(() => {
    if (ssoData) {
      setSsoIdentitiesProviders(ssoData?.getSSOIdentityProviders ?? []);
    }
  }, [ssoData, setSsoIdentitiesProviders]);

  return (
    <>
      <ToastOnQueryErrorEffect error={ssoError} />
      {loading || !ssoIdentitiesProviders.length ? (
        <StyledLinkContainer
          isDisabled={
            currentWorkspace?.hasValidEnterpriseValidityToken !== true
          }
        >
          <Link to={getSettingsPath(SettingsPath.NewSsoIdentityProvider)}>
            <SettingsCard
              title={t`Add SSO Identity Provider`}
              disabled={
                currentWorkspace?.hasValidEnterpriseValidityToken !== true
              }
              Icon={<IconKey />}
            />
          </Link>
        </StyledLinkContainer>
      ) : (
        <SettingsSsoIdentitiesProvidersListCardWrapper />
      )}
    </>
  );
};
