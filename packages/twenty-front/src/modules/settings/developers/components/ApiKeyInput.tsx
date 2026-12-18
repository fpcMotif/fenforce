import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useLingui } from '@lingui/react/macro';
import { IconCopy } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './ApiKeyInput.module.css';

type ApiKeyInputProps = { apiKey: string };

export const ApiKeyInput = ({ apiKey }: ApiKeyInputProps) => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();
  return (
    <div className={styles.container}>
      <div className={styles.linkContainer}>
        <SettingsTextInput
          instanceId="api-key-display"
          value={apiKey}
          fullWidth
        />
      </div>
      <Button
        startIcon={<IconCopy />}
        onClick={() => {
          copyToClipboard(apiKey, t`API Key copied to clipboard`);
        }}
      >{t`Copy`}</Button>
    </div>
  );
};
