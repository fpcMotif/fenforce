import { type CSSProperties } from 'react';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { getObjectColorWithFallback } from '@/object-metadata/utils/getObjectColorWithFallback';
import { isDefined } from 'twenty-shared/utils';
import { getIconTileColorShades } from 'twenty-ui/components';
import {
  IconEdit,
  IconPlus,
  IconSearch,
  IconTool,
  IconTrash,
  useIcons,
  type IconComponent,
} from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { useTheme } from 'twenty-ui/theme';
import { type SettingsAgentToolApplication } from '~/pages/settings/ai/types/SettingsAgentToolApplication';
import { type SettingsAgentToolMarketplaceApp } from '~/pages/settings/ai/types/SettingsAgentToolMarketplaceApp';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

import styles from './SettingsToolIcon.module.css';

type SettingsToolIconProps = {
  icon?: string | null;
  toolName?: string;
  objectName?: string;
  application?: ApplicationInfo;
  marketplaceApp?: MarketplaceAppInfo;
};

type ApplicationInfo = Pick<SettingsAgentToolApplication, 'name'>;

type MarketplaceAppInfo = Pick<SettingsAgentToolMarketplaceApp, 'logoUrl'>;

const getOperationIcon = (toolName: string): IconComponent | null => {
  if (toolName.startsWith('create_')) return IconPlus;
  if (toolName.startsWith('update_')) return IconEdit;
  if (toolName.startsWith('delete_')) return IconTrash;
  if (toolName.startsWith('find_') || toolName.startsWith('get_'))
    return IconSearch;

  return null;
};

export const SettingsToolIcon = ({
  icon,
  toolName,
  objectName,
  application,
  marketplaceApp,
}: SettingsToolIconProps) => {
  const { getIcon } = useIcons();
  const theme = useTheme();
  const { objectMetadataItems } = useObjectMetadataItems();

  if (isDefined(application) && isDefined(marketplaceApp?.logoUrl)) {
    return (
      <Avatar
        src={getAbsoluteImageUrl(marketplaceApp.logoUrl)}
        name={application.name}
        colorSeed={application.name}
        shape="square"
        size="xs"
      />
    );
  }

  if (isDefined(application)) {
    return (
      <Avatar
        name={application.name}
        colorSeed={application.name}
        shape="square"
        size="xs"
      />
    );
  }

  const MainIcon = isDefined(icon) ? getIcon(icon) : IconTool;
  const OperationIcon = isDefined(toolName) ? getOperationIcon(toolName) : null;

  const objectMetadata = isDefined(objectName)
    ? objectMetadataItems.find((item) => item.nameSingular === objectName)
    : undefined;

  const objectStyle = isDefined(objectMetadata)
    ? getIconTileColorShades(getObjectColorWithFallback(objectMetadata))
    : null;

  if (isDefined(OperationIcon)) {
    return (
      <div className={styles.compositeContainer}>
        <div
          className={styles.mainIconWrapper}
          style={
            {
              '--settings-tool-icon-bg':
                objectStyle?.backgroundColor ?? 'transparent',
              '--settings-tool-icon-border': objectStyle?.borderColor
                ? `1px solid ${objectStyle.borderColor}`
                : 'none',
            } as CSSProperties
          }
        >
          <MainIcon
            size="14px"
            stroke={theme.icon.stroke.md}
            color={objectStyle?.iconColor ?? theme.font.color.secondary}
          />
        </div>
        <div className={styles.operationOverlay}>
          <OperationIcon
            size="12px"
            stroke={theme.icon.stroke.md}
            color={theme.font.color.tertiary}
          />
        </div>
      </div>
    );
  }

  if (isDefined(objectStyle)) {
    return (
      <div className={styles.compositeContainer}>
        <div
          className={styles.mainIconWrapper}
          style={
            {
              '--settings-tool-icon-bg': objectStyle.backgroundColor,
              '--settings-tool-icon-border': objectStyle.borderColor
                ? `1px solid ${objectStyle.borderColor}`
                : 'none',
            } as CSSProperties
          }
        >
          <MainIcon
            size="14px"
            stroke={theme.icon.stroke.md}
            color={objectStyle.iconColor}
          />
        </div>
      </div>
    );
  }

  return (
    <MainIcon
      size={16}
      stroke={theme.icon.stroke.md}
      color={theme.font.color.tertiary}
    />
  );
};
