import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { type Control, Controller } from 'react-hook-form';

import { Select } from '@/ui/input/components/Select';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';

import { SettingsAccountsPasswordController } from '@/settings/accounts/components/SettingsAccountsPasswordController';
import {
  type ConnectionFormData,
  type ConnectionFormOutput,
} from '@/settings/accounts/hooks/useImapSmtpCaldavConnectionForm';
import { type AccountType } from 'twenty-shared/constants';
import { Section } from 'twenty-ui/components';

import styles from './SettingsAccountsConnectionForm.module.css';

type SettingsAccountsConnectionFormProps = {
  control: Control<ConnectionFormData, unknown, ConnectionFormOutput>;
  isEditing: boolean;
  existingProtocols?: AccountType[];
};

export const SettingsAccountsConnectionForm = ({
  control,
  isEditing,
  existingProtocols = [],
}: SettingsAccountsConnectionFormProps) => {
  const { t } = useLingui();

  const [isProtocolPasswordBeingEdited, setIsProtocolPasswordBeingEdited] =
    useState<Record<AccountType, boolean>>({
      IMAP: false,
      SMTP: false,
      CALDAV: false,
    });

  const isPasswordInputDisabled = (protocol: AccountType) =>
    existingProtocols.includes(protocol) &&
    !isProtocolPasswordBeingEdited[protocol];

  const getDescription = () => {
    if (isEditing) {
      return t`Update your account's configuration. Configure any combination of IMAP, SMTP, and CalDAV as needed.`;
    }
    return t`You can set up any combination of IMAP (receiving emails), SMTP (sending emails), and CalDAV (calendar sync).`;
  };

  const handlePortChange = (value: string) => Number(value);

  return (
    <Section.Root>
      <Section.Header title={t`Mail Account`} description={getDescription()} />
      <div className={styles.formContainer}>
        <Controller
          name="name"
          control={control}
          render={({ field, fieldState }) => (
            <SettingsTextInput
              instanceId="name-connection-form"
              label={t`Name`}
              placeholder={t`John Doe`}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
              required={false}
            />
          )}
        />

        <Controller
          name="handle"
          control={control}
          render={({ field, fieldState }) => (
            <SettingsTextInput
              instanceId="email-address-connection-form"
              label={t`Email Address`}
              placeholder={t`john.doe@example.com`}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />

        <div className={styles.connectionSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>{t`IMAP Configuration`}</h3>
            <p className={styles.sectionDescription}>
              {t`Configure IMAP settings to receive and sync your emails.`}{' '}
              {t`Leave blank if you don't need to import emails.`}
            </p>
          </div>

          <Controller
            name="IMAP.host"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="imap-host-connection-form"
                label={t`IMAP Server`}
                placeholder={t`imap.example.com`}
                value={field.value || ''}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            name="IMAP.username"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="imap-username-connection-form"
                label={t`IMAP Username (Optional)`}
                placeholder={t`john.doe`}
                type="text"
                value={field.value || ''}
                required={false}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <SettingsAccountsPasswordController
            protocol="IMAP"
            label={t`IMAP Password`}
            control={control}
            disabled={isPasswordInputDisabled('IMAP')}
            onUnlock={() =>
              setIsProtocolPasswordBeingEdited((prev) => ({
                ...prev,
                IMAP: true,
              }))
            }
          />

          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <Controller
                name="IMAP.port"
                control={control}
                render={({ field, fieldState }) => (
                  <SettingsTextInput
                    instanceId="imap-port-connection-form"
                    label={t`IMAP Port`}
                    type="number"
                    placeholder="993"
                    value={field?.value ? field.value : 993}
                    onChange={(value) =>
                      field.onChange(handlePortChange(value))
                    }
                    error={fieldState.error?.message}
                  />
                )}
              />
            </div>

            <div className={styles.fieldGroup}>
              <Controller
                name="IMAP.connectionSecurity"
                control={control}
                render={({ field }) => (
                  <Select
                    label={t`IMAP Connection security`}
                    options={[
                      { label: 'None', value: 'NONE' },
                      { label: 'STARTTLS', value: 'STARTTLS' },
                      { label: 'SSL/TLS', value: 'SSL_TLS' },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                    dropdownId="imap-connection-security-dropdown"
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className={styles.connectionSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>{t`SMTP Configuration`}</h3>
            <p className={styles.sectionDescription}>
              {t`Configure SMTP settings to send emails from your account.`}{' '}
              {t`Leave blank if you don't need to send emails.`}
            </p>
          </div>

          <Controller
            name="SMTP.host"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="smtp-host-connection-form"
                label={t`SMTP Server`}
                placeholder={t`smtp.example.com`}
                value={field.value || ''}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            name="SMTP.username"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="smtp-username-connection-form"
                label={t`SMTP Username`}
                placeholder={t`john.doe`}
                type="text"
                value={field.value || ''}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <SettingsAccountsPasswordController
            protocol="SMTP"
            label={t`SMTP Password`}
            control={control}
            disabled={isPasswordInputDisabled('SMTP')}
            onUnlock={() =>
              setIsProtocolPasswordBeingEdited((prev) => ({
                ...prev,
                SMTP: true,
              }))
            }
          />

          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <Controller
                name="SMTP.port"
                control={control}
                render={({ field, fieldState }) => (
                  <SettingsTextInput
                    instanceId="smtp-port-connection-form"
                    label={t`SMTP Port`}
                    type="number"
                    placeholder="587"
                    value={field?.value ? field.value : 587}
                    onChange={(value) =>
                      field.onChange(handlePortChange(value))
                    }
                    error={fieldState.error?.message}
                  />
                )}
              />
            </div>

            <div className={styles.fieldGroup}>
              <Controller
                name="SMTP.connectionSecurity"
                control={control}
                render={({ field }) => (
                  <Select
                    label={t`SMTP Connection security`}
                    options={[
                      { label: 'None', value: 'NONE' },
                      { label: 'STARTTLS', value: 'STARTTLS' },
                      { label: 'SSL/TLS', value: 'SSL_TLS' },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                    dropdownId="smtp-connection-security-dropdown"
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className={styles.connectionSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>{t`CalDAV Configuration`}</h3>
            <p className={styles.sectionDescription}>
              {t`Configure CalDAV settings to sync your calendar events.`}{' '}
              {t`Leave blank if you don't need calendar sync.`}
            </p>
          </div>

          <Controller
            name="CALDAV.host"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="caldav-host-connection-form"
                label={t`CalDAV Server`}
                placeholder={t`caldav.example.com`}
                value={field.value || ''}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            name="CALDAV.username"
            control={control}
            render={({ field, fieldState }) => (
              <SettingsTextInput
                instanceId="caldav-username-connection-form"
                label={t`CalDAV Username`}
                placeholder={t`john.doe`}
                required={false}
                value={field.value || ''}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <SettingsAccountsPasswordController
            protocol="CALDAV"
            label={t`CalDAV Password`}
            control={control}
            disabled={isPasswordInputDisabled('CALDAV')}
            onUnlock={() =>
              setIsProtocolPasswordBeingEdited((prev) => ({
                ...prev,
                CALDAV: true,
              }))
            }
          />
        </div>
      </div>
    </Section.Root>
  );
};
