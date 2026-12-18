import { Trans } from '@lingui/react/macro';
import { type Control, Controller } from 'react-hook-form';

import { type AccountType } from 'twenty-shared/constants';

import {
  type ConnectionFormData,
  type ConnectionFormOutput,
} from '@/settings/accounts/hooks/useImapSmtpCaldavConnectionForm';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { ClickToActionLink } from 'twenty-ui/primitives/navigation';

import styles from './SettingsAccountsPasswordController.module.css';

const MASKED_PASSWORD_PLACEHOLDER = '••••••••';

type SettingsAccountsPasswordControllerProps = {
  protocol: AccountType;
  label: string;
  control: Control<ConnectionFormData, unknown, ConnectionFormOutput>;
  disabled: boolean;
  onUnlock: () => void;
};

export const SettingsAccountsPasswordController = ({
  protocol,
  label,
  control,
  disabled,
  onUnlock,
}: SettingsAccountsPasswordControllerProps) => {
  return (
    <Controller
      name={`${protocol}.password`}
      control={control}
      render={({ field, fieldState }) => (
        <div className={styles.passwordFieldContainer}>
          <SettingsTextInput
            instanceId={`${protocol.toLowerCase()}-password-connection-form`}
            label={label}
            placeholder={disabled ? MASKED_PASSWORD_PLACEHOLDER : ''}
            type={disabled ? 'text' : 'password'}
            value={field.value || ''}
            onChange={field.onChange}
            error={fieldState.error?.message}
            disabled={disabled}
          />
          {disabled && (
            <ClickToActionLink
              className={styles.changePasswordLink}
              onClick={onUnlock}
            >
              <Trans>Change password</Trans>
            </ClickToActionLink>
          )}
        </div>
      )}
    />
  );
};
