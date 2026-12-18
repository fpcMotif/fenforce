import {
  SETTINGS_ROLE_OBJECT_PERMISSION_ICON_CONFIG,
  type SettingsRoleObjectPermissionKey,
} from '@/settings/roles/role-permissions/objects-permissions/constants/SettingsRoleObjectPermissionIconConfig';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './PermissionIcon.module.css';

type PermissionIconProps = {
  permission: SettingsRoleObjectPermissionKey;
  state: 'granted' | 'revoked';
};
const StyledIconWrapper = ({
  className,
  style,
  isRevoked,
  ...props
}: ComponentProps<'div'> & { isRevoked?: boolean }) => (
  <div
    className={clsx(styles.iconWrapper, className)}
    style={
      {
        ...style,
        '--icon-wrapper-1': (({ isRevoked }) =>
          isRevoked
            ? themeCssVariables.color.orange3
            : themeCssVariables.color.blue3)({ isRevoked, ...props } as {
          isRevoked?: boolean;
        }),
        '--icon-wrapper-2': (({ isRevoked }) =>
          isRevoked
            ? themeCssVariables.color.orange7
            : themeCssVariables.color.blue7)({ isRevoked, ...props } as {
          isRevoked?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
const StyledIcon = ({
  className,
  style,
  isRevoked,
  ...props
}: ComponentProps<'div'> & { isRevoked?: boolean }) => (
  <div
    className={clsx(styles.icon, className)}
    style={
      {
        ...style,
        '--icon-1': (({ isRevoked }) =>
          isRevoked
            ? themeCssVariables.color.orange
            : themeCssVariables.color.blue)({ isRevoked, ...props } as {
          isRevoked?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const PermissionIcon = ({ permission, state }: PermissionIconProps) => {
  const { Icon, IconForbidden } =
    SETTINGS_ROLE_OBJECT_PERMISSION_ICON_CONFIG[permission];

  const theme = useTheme();
  const isRevoked = state === 'revoked';

  return (
    <StyledIconWrapper isRevoked={isRevoked}>
      <StyledIcon isRevoked={isRevoked}>
        {isRevoked && <IconForbidden size={theme.icon.size.sm} />}
        {!isRevoked && <Icon size={theme.icon.size.sm} />}
      </StyledIcon>
    </StyledIconWrapper>
  );
};
