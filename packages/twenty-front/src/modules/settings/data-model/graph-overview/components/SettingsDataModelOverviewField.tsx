import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { objectMetadataItemsSelector } from '@/object-metadata/states/objectMetadataItemsSelector';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { Handle, Position } from '@xyflow/react';
import { isDefined } from 'twenty-shared/utils';
import { useTheme } from 'twenty-ui/theme';
import { RelationType } from '~/generated-metadata/graphql';

import styles from './SettingsDataModelOverviewField.module.css';

type ObjectFieldRowProps = {
  field: FieldMetadataItem;
};

export const ObjectFieldRow = ({ field }: ObjectFieldRowProps) => {
  const theme = useTheme();
  const objectMetadataItems = useAtomStateValue(objectMetadataItemsSelector);

  const relatedObjectId = field.relation?.targetObjectMetadata.id;

  const relatedObject = objectMetadataItems.find(
    (x) => x.id === relatedObjectId,
  );

  return (
    <div className={styles.row}>
      {isDefined(relatedObject) && (
        <ObjectMetadataIcon
          objectMetadataItem={relatedObject}
          size={theme.icon.size.md}
        />
      )}
      <div className={styles.fieldName}>{relatedObject?.labelPlural ?? ''}</div>
      <Handle
        type={
          field.relation?.type === RelationType.ONE_TO_MANY
            ? 'source'
            : 'target'
        }
        position={Position.Right}
        id={`${field.id}-right`}
        className={
          field.relation?.type === RelationType.ONE_TO_MANY
            ? 'right-handle source-handle'
            : 'right-handle target-handle'
        }
      />
      <Handle
        type={
          field.relation?.type === RelationType.ONE_TO_MANY
            ? 'source'
            : 'target'
        }
        position={Position.Left}
        id={`${field.id}-left`}
        className={
          field.relation?.type === RelationType.ONE_TO_MANY
            ? 'left-handle source-handle'
            : 'left-handle target-handle'
        }
      />
    </div>
  );
};
