import { useMemo } from 'react';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getLabelIdentifierFieldMetadataItem } from '@/object-metadata/utils/getLabelIdentifierFieldMetadataItem';
import { SettingsDataModelCardTitle } from '@/settings/data-model/components/SettingsDataModelCardTitle';
import { SettingsDataModelFieldPreviewWidget } from '@/settings/data-model/fields/preview/components/SettingsDataModelFieldPreviewWidget';
import { SettingsDataModelObjectPreview } from '@/settings/data-model/objects/components/SettingsDataModelObjectSummary';
import { SettingsDataModelObjectIdentifiersForm } from '@/settings/data-model/objects/forms/components/SettingsDataModelObjectIdentifiersForm';
import { Trans } from '@lingui/react/macro';
import { Card } from 'twenty-ui/primitives/surfaces';

import styles from './SettingsDataModelObjectSettingsFormCard.module.css';

type SettingsDataModelObjectSettingsFormCardProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
};

export const SettingsDataModelObjectSettingsFormCard = ({
  objectMetadataItem,
}: SettingsDataModelObjectSettingsFormCardProps) => {
  const labelIdentifierFieldMetadataItem = useMemo(() => {
    return getLabelIdentifierFieldMetadataItem({
      fields: objectMetadataItem.fields,
      labelIdentifierFieldMetadataId:
        objectMetadataItem.labelIdentifierFieldMetadataId,
    });
  }, [objectMetadataItem]);

  return (
    <Card.Root fullWidth>
      <div className={styles.topCardContentContainer}>
        <Card.Content divider>
          <SettingsDataModelCardTitle>
            <Trans>Preview</Trans>
          </SettingsDataModelCardTitle>
          {labelIdentifierFieldMetadataItem ? (
            <SettingsDataModelFieldPreviewWidget
              objectNameSingular={objectMetadataItem.nameSingular}
              fieldMetadataItem={labelIdentifierFieldMetadataItem}
              withFieldLabel={false}
            />
          ) : (
            <div className={styles.objectSummaryCardContainer}>
              <Card.Root>
                <div className={styles.objectSummaryCardContentContainer}>
                  <Card.Content>
                    <SettingsDataModelObjectPreview
                      objectMetadataItems={[objectMetadataItem]}
                    />
                  </Card.Content>
                </div>
              </Card.Root>
            </div>
          )}
        </Card.Content>
      </div>
      <Card.Content>
        <SettingsDataModelObjectIdentifiersForm
          objectMetadataItem={objectMetadataItem}
        />
      </Card.Content>
    </Card.Root>
  );
};
