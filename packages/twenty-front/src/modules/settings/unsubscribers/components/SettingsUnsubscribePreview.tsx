import { useLingui } from '@lingui/react/macro';

import { useUnsubscribeTopics } from '@/activities/emails/hooks/useUnsubscribeTopics';
import { Section } from 'twenty-ui/components';
import { Button, Checkbox } from 'twenty-ui/primitives/input';
import { HorizontalSeparator } from 'twenty-ui/primitives/layout';
import { Card } from 'twenty-ui/primitives/surfaces';
import { UnsubscribeTopicVisibility } from '~/generated-metadata/graphql';

import styles from './SettingsUnsubscribePreview.module.css';

export const SettingsUnsubscribePreview = () => {
  const { t } = useLingui();
  const { unsubscribeTopics, loading } = useUnsubscribeTopics();

  const publicTopics = unsubscribeTopics.filter(
    (topic) => topic.visibility === UnsubscribeTopicVisibility.PUBLIC,
  );

  const hasPublicTopics = publicTopics.length > 0;

  return (
    <Section.Root>
      <Section.Header
        title={t`Unsubscribe page`}
        description={
          hasPublicTopics
            ? t`Preview of the page recipients see when they unsubscribe`
            : t`Recipients can only unsubscribe from everything. Add a public topic to let them choose what they keep receiving.`
        }
      />
      <div className={styles.viewport}>
        {!loading && (
          <Card.Root className={styles.card} rounded>
            <div className={styles.header}>
              <Section.Header
                title={t`Do you want to unsubscribe?`}
                description={
                  hasPublicTopics
                    ? t`Confirm your preferences:`
                    : t`You will stop receiving these emails.`
                }
              />
            </div>
            {hasPublicTopics ? (
              <>
                <div className={styles.topics}>
                  {publicTopics.map((topic) => (
                    <div className={styles.topicRow} key={topic.id}>
                      <Checkbox
                        checked
                        onCheckedChange={() => {}}
                        aria-label={topic.name ?? t`Untitled topic`}
                      />
                      {topic.name ?? t`Untitled topic`}
                    </div>
                  ))}
                </div>
                <Button
                  fullWidth
                  variant="solid"
                  color="accent"
                >{t`Update`}</Button>
                <HorizontalSeparator text={t`Or`} noMargin />
                <Button
                  fullWidth
                  variant="outline"
                >{t`Unsubscribe all`}</Button>
              </>
            ) : (
              <Button
                fullWidth
                variant="solid"
                color="accent"
              >{t`Unsubscribe`}</Button>
            )}
          </Card.Root>
        )}
      </div>
    </Section.Root>
  );
};
