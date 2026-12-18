import { type Node, type NodeProps } from '@xyflow/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { isHiddenSystemField } from '@/object-metadata/utils/isHiddenSystemField';
import { useFindManyRecords } from '@/object-record/hooks/useFindManyRecords';
import { ObjectFieldRow } from '@/settings/data-model/graph-overview/components/SettingsDataModelOverviewField';
import { FieldMetadataType } from '~/generated-metadata/graphql';

import { SettingsItemTypeTag } from '@/settings/components/SettingsItemTypeTag';
import { ObjectFieldRowWithoutRelation } from '@/settings/data-model/graph-overview/components/SettingsDataModelOverviewFieldWithoutRelation';
import '@xyflow/react/dist/style.css';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { IconChevronDown, IconChevronUp } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsDataModelOverviewObject.module.css';

type SettingsDataModelOverviewObjectNode = Node<
  EnrichedObjectMetadataItem,
  'object'
>;
type SettingsDataModelOverviewObjectProps =
  NodeProps<SettingsDataModelOverviewObjectNode>;

export const SettingsDataModelOverviewObject = ({
  data: objectMetadataItem,
}: SettingsDataModelOverviewObjectProps) => {
  const theme = useTheme();
  const { formatNumber } = useNumberFormat();
  const [otherFieldsExpanded, setOtherFieldsExpanded] = useState(false);

  const { totalCount } = useFindManyRecords({
    objectNameSingular: objectMetadataItem.nameSingular,
  });

  const fields = objectMetadataItem.fields.filter(
    (x) => !isHiddenSystemField(x) && x.isActive,
  );

  const countNonRelation = fields.filter(
    (x) => x.type !== FieldMetadataType.RELATION,
  ).length;

  return (
    <div className={styles.node}>
      <div className={styles.header}>
        <div
          className={styles.objectName}
          onMouseEnter={() => {}}
          onMouseLeave={() => {}}
        >
          <div className={styles.objectLinkContainer}>
            <Link
              to={getSettingsPath(SettingsPath.Objects, {
                objectNamePlural: objectMetadataItem.namePlural,
              })}
            >
              <ObjectMetadataIcon
                objectMetadataItem={objectMetadataItem}
                size={theme.icon.size.md}
              />
              {objectMetadataItem.labelPlural}
            </Link>
          </div>
          <div className={styles.objectInstanceCount}>
            {' '}
            · {isDefined(totalCount) ? formatNumber(totalCount) : totalCount}
          </div>
        </div>
        <SettingsItemTypeTag item={objectMetadataItem} />
      </div>

      <div className={styles.innerCard}>
        {fields
          .filter((x) => x.type === FieldMetadataType.RELATION)
          .map((field) => (
            <div className={styles.cardRow} key={field.id}>
              <ObjectFieldRow field={field} />
            </div>
          ))}
        {countNonRelation > 0 && (
          <>
            <div
              className={styles.cardRowOther}
              onClick={() => setOtherFieldsExpanded(!otherFieldsExpanded)}
            >
              {otherFieldsExpanded ? (
                <IconChevronUp size={theme.icon.size.md} />
              ) : (
                <IconChevronDown size={theme.icon.size.md} />
              )}
              <div className={styles.cardRowText}>
                {countNonRelation} fields
              </div>
            </div>
            {otherFieldsExpanded &&
              fields
                .filter((x) => x.type !== FieldMetadataType.RELATION)
                .map((field) => (
                  <div className={styles.cardRow} key={field.id}>
                    <ObjectFieldRowWithoutRelation field={field} />
                  </div>
                ))}
          </>
        )}
      </div>
    </div>
  );
};
