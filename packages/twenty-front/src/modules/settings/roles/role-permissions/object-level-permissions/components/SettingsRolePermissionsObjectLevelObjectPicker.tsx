/* oxlint-disable twenty/no-navigate-prefer-link */
import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { useGetIsMetadataItemCustom } from '@/object-metadata/hooks/useGetIsMetadataItemCustom';
import { SettingsCard } from '@/settings/components/SettingsCard';
import { useFilterObjectMetadataItemsWithPermissionOverride } from '@/settings/roles/role-permissions/object-level-permissions/hooks/useFilterObjectWithPermissionOverride';
import { useObjectMetadataItemsThatCanHavePermission } from '@/settings/roles/role-permissions/object-level-permissions/hooks/useObjectMetadataItemsThatCanHavePermission';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { Section } from 'twenty-ui/components';
import { IconSearch } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';

import styles from './SettingsRolePermissionsObjectLevelObjectPicker.module.css';

export const SettingsRolePermissionsObjectLevelObjectPicker = ({
  roleId,
}: {
  roleId: string;
}) => {
  const theme = useTheme();
  const navigate = useNavigateSettings();
  const getIsMetadataItemCustom = useGetIsMetadataItemCustom();
  const [searchParams] = useSearchParams();
  const fromAgentId = searchParams.get('fromAgent');
  const [searchFilter, setSearchFilter] = useState('');

  const { objectMetadataItemsThatCanHavePermission } =
    useObjectMetadataItemsThatCanHavePermission();

  const handleSearchChange = (text: string) => {
    setSearchFilter(text);
  };

  const handleSelectObjectMetadata = (objectMetadataId: string) => {
    navigate(
      SettingsPath.RoleObjectLevel,
      { roleId, objectMetadataId },
      fromAgentId ? { fromAgent: fromAgentId } : undefined,
    );
  };

  const { filterObjectMetadataItemsWithPermissionOverride } =
    useFilterObjectMetadataItemsWithPermissionOverride({
      roleId,
    });

  const objectMetadataItemIdsWithPermission =
    objectMetadataItemsThatCanHavePermission
      .filter(filterObjectMetadataItemsWithPermissionOverride)
      .map((objectMetadataItem) => objectMetadataItem.id);

  const filteredObjectMetadataItems =
    objectMetadataItemsThatCanHavePermission.filter(
      (objectMetadataItem) =>
        objectMetadataItem.labelPlural
          .toLowerCase()
          .includes(searchFilter.toLowerCase()) &&
        !objectMetadataItemIdsWithPermission.includes(objectMetadataItem.id),
    );

  const standardObjects = filteredObjectMetadataItems.filter(
    (item) => !getIsMetadataItemCustom(item),
  );
  const customObjects = filteredObjectMetadataItems.filter((item) =>
    getIsMetadataItemCustom(item),
  );

  return (
    <div className={styles.typeSelectContainer}>
      <Section.Root>
        <div className={styles.searchContainer}>
          <div className={styles.searchInputContainer}>
            <SettingsTextInput
              instanceId="role-permissions-object-search"
              value={searchFilter}
              onChange={handleSearchChange}
              placeholder={t`Search an object`}
              fullWidth
              LeftIcon={IconSearch}
              sizeVariant="lg"
            />
          </div>
        </div>
      </Section.Root>

      {standardObjects.length > 0 && (
        <Section.Root>
          <Section.Header
            title={t`Standard`}
            description={t`All the standard objects`}
          />
          <div className={styles.container}>
            {standardObjects.map((objectMetadataItem) => (
              <div
                className={styles.cardContainer}
                key={objectMetadataItem.id}
                onClick={() =>
                  handleSelectObjectMetadata(objectMetadataItem.id)
                }
              >
                <SettingsCard
                  Icon={
                    <ObjectMetadataIcon
                      objectMetadataItem={objectMetadataItem}
                      size={theme.icon.size.lg}
                      stroke={theme.icon.stroke.sm}
                    />
                  }
                  title={objectMetadataItem.labelPlural}
                />
              </div>
            ))}
          </div>
        </Section.Root>
      )}
      {customObjects.length > 0 && (
        <Section.Root>
          <Section.Header
            title={t`Custom`}
            description={t`All your custom objects`}
          />
          <div className={styles.container}>
            {customObjects.map((objectMetadataItem) => (
              <div
                className={styles.cardContainer}
                key={objectMetadataItem.id}
                onClick={() =>
                  handleSelectObjectMetadata(objectMetadataItem.id)
                }
              >
                <SettingsCard
                  Icon={
                    <ObjectMetadataIcon
                      objectMetadataItem={objectMetadataItem}
                      size={theme.icon.size.lg}
                      stroke={theme.icon.stroke.sm}
                    />
                  }
                  title={objectMetadataItem.labelPlural}
                />
              </div>
            ))}
          </div>
        </Section.Root>
      )}
    </div>
  );
};
