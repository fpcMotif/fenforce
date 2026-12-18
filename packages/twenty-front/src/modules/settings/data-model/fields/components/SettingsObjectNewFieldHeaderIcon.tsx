import {
  ObjectMetadataIcon,
  type ObjectMetadataIconInput,
} from '@/object-metadata/components/ObjectMetadataIcon';

import styles from './SettingsObjectNewFieldHeaderIcon.module.css';

type SettingsObjectNewFieldHeaderIconProps = {
  objectMetadataItem: ObjectMetadataIconInput;
};

export const SettingsObjectNewFieldHeaderIcon = ({
  objectMetadataItem,
}: SettingsObjectNewFieldHeaderIconProps) => (
  <div className={styles.objectIconContainer}>
    <ObjectMetadataIcon objectMetadataItem={objectMetadataItem} />
  </div>
);
