import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { SettingsDataModelFieldPreview } from '@/settings/data-model/fields/preview/components/SettingsDataModelFieldPreview';
import { SettingsDataModelObjectPreview } from '@/settings/data-model/objects/components/SettingsDataModelObjectSummary';
import { Card } from 'twenty-ui/primitives/surfaces';
import { computeMetadataNameFromLabel } from '~/pages/settings/data-model/utils/computeMetadataNameFromLabel';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldPreviewWidget.module.css';

type SettingsDataModelFieldPreviewWidgetProps = {
  className?: string;
  fieldMetadataItem: Pick<
    FieldMetadataItem,
    'icon' | 'label' | 'type' | 'defaultValue' | 'options' | 'settings'
  >;
  objectNameSingular: string;
  shrink?: boolean;
  withFieldLabel?: boolean;
  pluralizeLabel?: boolean;
  fullWidth?: boolean;
};

export const SettingsDataModelFieldPreviewWidget = ({
  className,
  fieldMetadataItem,
  objectNameSingular,
  shrink,
  withFieldLabel = true,
  pluralizeLabel = false,
}: SettingsDataModelFieldPreviewWidgetProps) => {
  const { objectMetadataItem } = useObjectMetadataItem({
    objectNameSingular,
  });

  return (
    <div className={clsx(styles.cardContainer, className)}>
      <Card.Root fullWidth>
        <div className={styles.cardContentContainer}>
          <Card.Content>
            <SettingsDataModelObjectPreview
              objectMetadataItems={[objectMetadataItem]}
              pluralizeLabel={pluralizeLabel}
            />
            <SettingsDataModelFieldPreview
              objectNameSingular={objectNameSingular}
              fieldMetadataItem={{
                label: fieldMetadataItem.label,
                icon: fieldMetadataItem.icon,
                defaultValue: fieldMetadataItem.defaultValue,
                options: fieldMetadataItem.options,
                settings: fieldMetadataItem.settings,
                type: fieldMetadataItem.type,
                name: computeMetadataNameFromLabel(fieldMetadataItem.label),
              }}
              shrink={shrink}
              withFieldLabel={withFieldLabel}
            />
          </Card.Content>
        </div>
      </Card.Root>
    </div>
  );
};
