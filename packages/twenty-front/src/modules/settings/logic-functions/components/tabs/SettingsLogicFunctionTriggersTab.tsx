import { type LogicFunctionFormValues } from '@/logic-functions/hooks/useLogicFunctionUpdateFormState';
import { SettingsLogicFunctionCronTriggerSection } from '@/settings/logic-functions/components/triggers/SettingsLogicFunctionCronTriggerSection';
import { SettingsLogicFunctionDatabaseEventTriggerSection } from '@/settings/logic-functions/components/triggers/SettingsLogicFunctionDatabaseEventTriggerSection';
import { SettingsLogicFunctionHttpTriggerSection } from '@/settings/logic-functions/components/triggers/SettingsLogicFunctionHttpTriggerSection';
import { SettingsLogicFunctionToolTriggerSection } from '@/settings/logic-functions/components/triggers/SettingsLogicFunctionToolTriggerSection';
import { SettingsLogicFunctionWorkflowActionTriggerSection } from '@/settings/logic-functions/components/triggers/SettingsLogicFunctionWorkflowActionTriggerSection';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { Callout } from 'twenty-ui/components';
import { IconInfoCircle } from 'twenty-ui/icon';

import styles from './SettingsLogicFunctionTriggersTab.module.css';

export const SettingsLogicFunctionTriggersTab = ({
  formValues,
  onChange,
  readonly = false,
  applicationName,
}: {
  formValues: LogicFunctionFormValues;
  onChange: <TKey extends keyof LogicFunctionFormValues>(
    key: TKey,
  ) => (value: LogicFunctionFormValues[TKey]) => void;
  readonly?: boolean;
  applicationName?: string;
}) => {
  const { t } = useLingui();

  const hasAnyTrigger =
    isDefined(formValues.httpRouteTriggerSettings) ||
    isDefined(formValues.cronTriggerSettings) ||
    isDefined(formValues.databaseEventTriggerSettings) ||
    isDefined(formValues.toolTriggerSettings) ||
    isDefined(formValues.workflowActionTriggerSettings);

  if (readonly && !hasAnyTrigger) {
    return isDefined(applicationName) ? (
      <div className={styles.calloutWrapper}>
        <Callout
          variant="info"
          Icon={IconInfoCircle}
          title={t`Bundled with ${applicationName}`}
          description={t`This function has no trigger configured, so it can only be invoked from the Test tab or by other functions.`}
        />
      </div>
    ) : (
      <div className={styles.emptyState}>
        {t`No trigger is configured for this function.`}
      </div>
    );
  }

  return (
    <>
      <SettingsLogicFunctionHttpTriggerSection
        value={formValues.httpRouteTriggerSettings}
        onChange={onChange('httpRouteTriggerSettings')}
        readonly={readonly}
      />
      <SettingsLogicFunctionCronTriggerSection
        value={formValues.cronTriggerSettings}
        onChange={onChange('cronTriggerSettings')}
        readonly={readonly}
      />
      <SettingsLogicFunctionDatabaseEventTriggerSection
        value={formValues.databaseEventTriggerSettings}
        onChange={onChange('databaseEventTriggerSettings')}
        readonly={readonly}
      />
      <SettingsLogicFunctionToolTriggerSection
        value={formValues.toolTriggerSettings}
        onChange={onChange('toolTriggerSettings')}
        readonly={readonly}
      />
      <SettingsLogicFunctionWorkflowActionTriggerSection
        value={formValues.workflowActionTriggerSettings}
        onChange={onChange('workflowActionTriggerSettings')}
        readonly={readonly}
      />
      {!readonly && !hasAnyTrigger && (
        <div className={styles.emptyState}>
          {t`No trigger is enabled. Toggle one of the options above to choose how this function gets invoked.`}
        </div>
      )}
    </>
  );
};
