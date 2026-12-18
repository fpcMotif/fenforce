import { t } from '@lingui/core/macro';

import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsItemTypeTag } from '@/settings/components/SettingsItemTypeTag';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { IconBox } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsDataModelObjectSummary.module.css';

export type SettingsDataModelObjectPreviewProps = {
  className?: string;
  objectMetadataItems: Pick<
    EnrichedObjectMetadataItem,
    | 'icon'
    | 'labelSingular'
    | 'labelPlural'
    | 'applicationId'
    | 'isRemote'
    | 'nameSingular'
    | 'color'
    | 'isSystem'
  >[];
  pluralizeLabel?: boolean;
};

type SettingsDataModelObjectPreviewItemProps = {
  objectMetadataItem: Pick<
    EnrichedObjectMetadataItem,
    | 'icon'
    | 'labelSingular'
    | 'labelPlural'
    | 'applicationId'
    | 'isRemote'
    | 'nameSingular'
    | 'color'
    | 'isSystem'
  >;
  pluralizeLabel: boolean;
  index: number;
};

const SettingsDataModelObjectPreviewItem = ({
  objectMetadataItem,
  pluralizeLabel = true,
  index,
}: SettingsDataModelObjectPreviewItemProps) => {
  const theme = useTheme();

  return (
    <>
      {index > 0 && <div className={styles.separator} />}
      <div
        className={styles.objectPreview}
        key={`${objectMetadataItem.labelSingular}-${index}`}
      >
        <div className={styles.objectName}>
          <div className={styles.iconContainer}>
            <ObjectMetadataIcon
              objectMetadataItem={objectMetadataItem}
              size={theme.icon.size.sm}
              stroke={theme.icon.stroke.md}
            />
          </div>
          <OverflowingTextWithTooltip
            text={
              pluralizeLabel
                ? objectMetadataItem.labelPlural
                : objectMetadataItem.labelSingular
            }
          />
        </div>
        <SettingsItemTypeTag item={objectMetadataItem} />
      </div>
    </>
  );
};

const SettingsDataModelObjectPreviewOtherObjects = ({
  selected,
}: {
  selected: number;
}) => {
  const theme = useTheme();

  return (
    <>
      <div className={styles.separator} />
      <div className={styles.objectPreview} key={`other-objects`}>
        <div className={styles.objectName}>
          <div className={styles.iconContainer}>
            <IconBox
              size={theme.icon.size.sm}
              stroke={theme.icon.stroke.md}
              color={theme.font.color.tertiary}
            />
          </div>
          <div className={styles.overflowingTextWithTooltip}>
            <OverflowingTextWithTooltip text={t`Other objects`} />
          </div>
        </div>
        <div className={styles.number}>
          <OverflowingTextWithTooltip text={`${selected - 3}`} />
        </div>
      </div>
    </>
  );
};

export const SettingsDataModelObjectPreview = ({
  objectMetadataItems,
  pluralizeLabel = true,
}: SettingsDataModelObjectPreviewProps) => {
  let selected = 0;

  return (
    <>
      {objectMetadataItems.map((objectMetadataItem, index) => {
        selected++;
        return selected <= 3 ? (
          <SettingsDataModelObjectPreviewItem
            key={`${objectMetadataItem.labelSingular}-${index}`}
            objectMetadataItem={objectMetadataItem}
            pluralizeLabel={pluralizeLabel}
            index={index}
          />
        ) : (
          <></>
        );
      })}
      {selected > 3 && (
        <SettingsDataModelObjectPreviewOtherObjects selected={selected} />
      )}
    </>
  );
};
