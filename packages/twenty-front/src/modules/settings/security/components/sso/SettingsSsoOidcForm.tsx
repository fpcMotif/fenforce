/* @license Enterprise */

import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useLingui } from '@lingui/react/macro';
import { Controller, useFormContext } from 'react-hook-form';
import { Section } from 'twenty-ui/components';
import { IconCopy } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { REACT_APP_SERVER_BASE_URL } from '~/config';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './SettingsSsoOidcForm.module.css';

export const SettingsSsoOidcForm = () => {
  const { control } = useFormContext();
  const { copyToClipboard } = useCopyToClipboard();
  const { t } = useLingui();

  const authorizedUrl = window.location.origin;
  const redirectionUrl = `${REACT_APP_SERVER_BASE_URL}/auth/oidc/callback`;

  return (
    <>
      <Section.Root>
        <Section.Header
          title={t`Client Settings`}
          description={t`Provide your OIDC provider details`}
        />
        <div className={styles.inputsContainer}>
          <div className={styles.container}>
            <div className={styles.linkContainer}>
              <SettingsTextInput
                instanceId="sso-oidc-authorized-uri"
                readOnly={true}
                label={t`Authorized URI`}
                value={authorizedUrl}
                fullWidth
              />
            </div>
            <div className={styles.buttonCopy}>
              <Button
                startIcon={<IconCopy />}
                onClick={() => {
                  copyToClipboard(
                    authorizedUrl,
                    t`Authorized URL copied to clipboard`,
                  );
                }}
                type="button"
              >{t`Copy`}</Button>
            </div>
          </div>
          <div className={styles.container}>
            <div className={styles.linkContainer}>
              <SettingsTextInput
                instanceId="sso-oidc-redirection-uri"
                readOnly={true}
                label={t`Redirection URI`}
                value={redirectionUrl}
                fullWidth
              />
            </div>
            <div className={styles.buttonCopy}>
              <Button
                startIcon={<IconCopy />}
                onClick={() => {
                  copyToClipboard(
                    redirectionUrl,
                    t`Redirect URL copied to clipboard`,
                  );
                }}
                type="button"
              >{t`Copy`}</Button>
            </div>
          </div>
        </div>
      </Section.Root>
      <Section.Root>
        <Section.Header
          title={t`Identity Provider`}
          description={t`Enter the credentials to set the connection`}
        />
        <div className={styles.inputsContainer}>
          <Controller
            name="clientID"
            control={control}
            render={({ field: { onChange, value } }) => (
              <SettingsTextInput
                instanceId="sso-oidc-client-id"
                autoComplete="off"
                label={t`Client ID`}
                value={value}
                onChange={onChange}
                fullWidth
                placeholder="900960562328-36306ohbk8e3.apps.googleusercontent.com"
              />
            )}
          />
          <Controller
            name="clientSecret"
            control={control}
            render={({ field: { onChange, value } }) => (
              <SettingsTextInput
                instanceId="sso-oidc-client-secret"
                autoComplete="off"
                type="password"
                label={t`Client Secret`}
                value={value}
                onChange={onChange}
                fullWidth
                placeholder="****************************"
              />
            )}
          />
          <Controller
            name="issuer"
            control={control}
            render={({ field: { onChange, value } }) => (
              <SettingsTextInput
                instanceId="sso-oidc-issuer"
                autoComplete="off"
                label={t`Issuer URI`}
                value={value}
                onChange={onChange}
                fullWidth
                placeholder="https://accounts.google.com"
              />
            )}
          />
        </div>
      </Section.Root>
    </>
  );
};
