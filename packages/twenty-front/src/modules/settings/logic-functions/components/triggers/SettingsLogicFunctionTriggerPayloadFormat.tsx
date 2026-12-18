import { useLingui } from '@lingui/react/macro';
import { CodeEditor } from 'twenty-ui/components/code-editor';

import styles from './SettingsLogicFunctionTriggerPayloadFormat.module.css';

export const SettingsLogicFunctionTriggerPayloadFormat = ({
  payload,
  hint,
}: {
  payload: object;
  hint?: string;
}) => {
  const { t } = useLingui();

  return (
    <div className={styles.container}>
      <span className={styles.label}>{t`Sample input`}</span>
      <CodeEditor
        value={JSON.stringify(payload, null, 2)}
        language="json"
        height={140}
        options={{ readOnly: true }}
      />
      {hint !== undefined && <span className={styles.hint}>{hint}</span>}
    </div>
  );
};
