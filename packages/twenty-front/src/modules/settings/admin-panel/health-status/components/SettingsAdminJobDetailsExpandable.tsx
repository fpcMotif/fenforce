import { t } from '@lingui/core/macro';
import { JsonTree } from 'twenty-ui/components';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';
import { type QueueJob } from '~/generated-admin/graphql';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './SettingsAdminJobDetailsExpandable.module.css';

type SettingsAdminJobDetailsExpandableProps = {
  job: QueueJob;
  isExpanded: boolean;
};

export const SettingsAdminJobDetailsExpandable = ({
  job,
  isExpanded,
}: SettingsAdminJobDetailsExpandableProps) => {
  const { copyToClipboard } = useCopyToClipboard();

  const hasData = job.data && Object.keys(job.data).length > 0;
  const hasReturnValue =
    job.returnValue && Object.keys(job.returnValue).length > 0;
  const hasLogs = job.logs && job.logs.length > 0;
  const hasStacktrace = job.stackTrace && job.stackTrace.length > 0;
  const hasFailedReason = job.failedReason;

  const isAnyNode = () => true;

  return (
    <AnimatedExpandableContainer
      isExpanded={isExpanded}
      dimension="height"
      mode="scroll-height"
    >
      <div className={styles.detailsContainer}>
        {hasFailedReason && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t`Error Message`}</div>
            <pre className={styles.preformattedText}>{job.failedReason}</pre>
          </div>
        )}

        {hasStacktrace && job.stackTrace && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t`Stack Trace`}</div>
            <pre className={styles.preformattedText}>
              {job.stackTrace.join('\n')}
            </pre>
          </div>
        )}

        {hasReturnValue && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t`Return Value`}</div>
            <JsonTree
              value={job.returnValue}
              shouldExpandNodeInitially={isAnyNode}
              emptyArrayLabel={t`Empty Array`}
              emptyObjectLabel={t`Empty Object`}
              emptyStringLabel={t`[empty string]`}
              arrowButtonCollapsedLabel={t`Expand`}
              arrowButtonExpandedLabel={t`Collapse`}
              onNodeValueClick={copyToClipboard}
            />
          </div>
        )}

        {hasData && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t`Job Data`}</div>
            <JsonTree
              value={job.data}
              shouldExpandNodeInitially={isAnyNode}
              emptyArrayLabel={t`Empty Array`}
              emptyObjectLabel={t`Empty Object`}
              emptyStringLabel={t`[empty string]`}
              arrowButtonCollapsedLabel={t`Expand`}
              arrowButtonExpandedLabel={t`Collapse`}
              onNodeValueClick={copyToClipboard}
            />
          </div>
        )}

        {hasLogs && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>{t`Logs`}</div>
            {job.logs?.map((log, index) => (
              <div className={styles.logEntry} key={index}>
                {log}
              </div>
            ))}
          </div>
        )}
      </div>
    </AnimatedExpandableContainer>
  );
};
