import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { SettingsDataModelRelationFieldPreview } from '@/settings/data-model/fields/preview/components/SettingsDataModelRelationFieldPreview';
import { SettingsDataModelObjectPreview } from '@/settings/data-model/objects/components/SettingsDataModelObjectSummary';
import { isDefined } from 'twenty-shared/utils';
import { Card } from 'twenty-ui/primitives/surfaces';
import { clsx } from 'clsx';

import styles from './SettingsDataModelRelationFieldPreviewSubWidget.module.css';

export type SettingsDataModelRelationFieldPreviewSubWidgetProps = {
  fieldMetadataItem: Pick<
    FieldMetadataItem,
    'icon' | 'label' | 'type' | 'settings'
  >;
  objectNameSingulars: string[];
  fieldPreviewTargetObjectNameSingular: string;
  shrink?: boolean;
  withFieldLabel?: boolean;
  className?: string;
  pluralizeLabel?: boolean;
};

export const SettingsDataModelRelationFieldPreviewSubWidget = ({
  className,
  fieldMetadataItem,
  objectNameSingulars,
  fieldPreviewTargetObjectNameSingular,
  shrink,
  withFieldLabel = true,
  pluralizeLabel = false,
}: SettingsDataModelRelationFieldPreviewSubWidgetProps) => {
  const { objectMetadataItems } = useObjectMetadataItems();

  const targetObjectMetadataItems = objectNameSingulars
    .map((nameSingular) =>
      objectMetadataItems.find((item) => item.nameSingular === nameSingular),
    )
    .filter(isDefined);

  return (
    <div className={clsx(styles.cardContainer, className)}>
      <Card.Root fullWidth>
        <div className={styles.cardContentContainer}>
          <Card.Content>
            <SettingsDataModelObjectPreview
              objectMetadataItems={targetObjectMetadataItems}
              pluralizeLabel={pluralizeLabel}
            />
            <SettingsDataModelRelationFieldPreview
              fieldMetadataItem={fieldMetadataItem}
              relationTargetObjectNameSingular={
                fieldPreviewTargetObjectNameSingular
              }
              shrink={shrink}
              withFieldLabel={withFieldLabel}
            />
          </Card.Content>
        </div>
      </Card.Root>
    </div>
  );
};
