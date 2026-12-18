import { IconVariablePlus } from 'twenty-ui/icon';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

import { type VariablePickerComponent } from '@/object-record/record-field/ui/form-types/types/VariablePickerComponent';
import { SettingsRolePermissionsObjectLevelRecordLevelPermissionMeValueSelect } from '@/settings/roles/role-permissions/object-level-permissions/record-level-permissions/components/SettingsRolePermissionsObjectLevelRecordLevelPermissionMeValueSelect';
import { Dropdown } from '@/ui/layout/dropdown/components/Dropdown';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsRolePermissionsObjectLevelRecordLevelPermissionVariablePicker.module.css';
const StyledRecordLevelPermissionPickerContainer = ({
  className,
  style,
  multiline,
  readonly,
  ...props
}: ComponentProps<'div'> & {
  multiline?: boolean;
  readonly?: boolean;
}) => (
  <div
    className={clsx(styles.recordLevelPermissionPickerContainer, className)}
    style={
      {
        ...style,
        '--record-level-permission-picker-container-1': (({ multiline }) =>
          multiline
            ? 'transparent'
            : themeCssVariables.background.transparent.lighter)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-2': (({ multiline }) =>
          multiline
            ? 'none'
            : `1px solid ${themeCssVariables.border.color.medium}`)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-3': (({ multiline }) =>
          multiline ? '0' : themeCssVariables.border.radius.sm)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-4': (({ multiline }) =>
          multiline ? themeCssVariables.border.radius.sm : '0')({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-5': (({ multiline }) =>
          multiline ? '0' : themeCssVariables.border.radius.sm)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-6': (({ multiline }) =>
          multiline
            ? themeCssVariables.font.color.primary
            : themeCssVariables.font.color.tertiary)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-7': (({ multiline }) =>
          multiline ? 'default' : 'pointer')({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-8': (({ multiline }) =>
          multiline
            ? `${themeCssVariables.spacing['0.5']} ${themeCssVariables.spacing[0]}`
            : themeCssVariables.spacing[2])({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-9': (({ multiline }) =>
          multiline ? 'absolute' : 'relative')({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-10': (({ multiline }) =>
          multiline ? themeCssVariables.spacing[0] : 'auto')({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-11': (({ multiline }) =>
          multiline ? themeCssVariables.spacing[0] : 'auto')({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
        '--record-level-permission-picker-container-12': (({ readonly }) =>
          readonly
            ? 'transparent'
            : themeCssVariables.background.transparent.light)({
          multiline,
          readonly,
          ...props,
        } as {
          multiline?: boolean;
          readonly?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const createRecordLevelPermissionVariablePicker = (
  recordFilterId: string,
  onMeSelect: (
    workspaceMemberFieldMetadataId: string,
    workspaceMemberSubFieldName?: string | null,
  ) => void,
): VariablePickerComponent => {
  const RecordLevelPermissionVariablePicker: VariablePickerComponent = ({
    instanceId,
    disabled,
    multiline,
  }) => {
    const theme = useTheme();

    return (
      <Dropdown
        dropdownId={`record-level-permission-me-picker-${instanceId}-${recordFilterId}`}
        clickableComponent={
          <StyledRecordLevelPermissionPickerContainer
            multiline={multiline}
            readonly={disabled}
          >
            <IconVariablePlus size={theme.icon.size.sm} />
          </StyledRecordLevelPermissionPickerContainer>
        }
        dropdownComponents={
          <SettingsRolePermissionsObjectLevelRecordLevelPermissionMeValueSelect
            onSelect={onMeSelect}
            recordFilterId={recordFilterId}
          />
        }
        dropdownPlacement="bottom-end"
      />
    );
  };

  return RecordLevelPermissionVariablePicker;
};
