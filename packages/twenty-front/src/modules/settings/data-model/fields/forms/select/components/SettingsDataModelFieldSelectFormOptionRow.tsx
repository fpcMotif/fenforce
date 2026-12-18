import { type FieldMetadataItemOption } from '@/object-metadata/types/FieldMetadataItem';
import { AdvancedSettingsWrapper } from '@/settings/components/AdvancedSettingsWrapper';
import { OPTION_VALUE_MAXIMUM_LENGTH } from '@/settings/data-model/constants/OptionValueMaximumLength';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Dropdown } from '@/ui/layout/dropdown/components/Dropdown';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { DropdownMenuItemsContainer } from '@/ui/layout/dropdown/components/DropdownMenuItemsContainer';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { t } from '@lingui/core/macro';
import { LightIconButton, type ColorLabels } from 'twenty-ui/components';
import {
  IconCheck,
  IconDotsVertical,
  IconGripVertical,
  IconTrash,
  IconX,
} from 'twenty-ui/icon';
import { ColorSample } from 'twenty-ui/primitives/data-display';
import { ListItem } from 'twenty-ui/primitives/navigation';
import { MAIN_COLOR_NAMES, useTheme } from 'twenty-ui/theme';

import { computeOptionValueFromLabel } from '~/pages/settings/data-model/utils/computeOptionValueFromLabel';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldSelectFormOptionRow.module.css';

const useColorLabels = (): ColorLabels => ({
  gray: t`Gray`,
  tomato: t`Tomato`,
  red: t`Red`,
  ruby: t`Ruby`,
  crimson: t`Crimson`,
  pink: t`Pink`,
  plum: t`Plum`,
  purple: t`Purple`,
  violet: t`Violet`,
  iris: t`Iris`,
  cyan: t`Cyan`,
  turquoise: t`Turquoise`,
  sky: t`Sky`,
  blue: t`Blue`,
  jade: t`Jade`,
  green: t`Green`,
  grass: t`Grass`,
  mint: t`Mint`,
  lime: t`Lime`,
  bronze: t`Bronze`,
  gold: t`Gold`,
  brown: t`Brown`,
  orange: t`Orange`,
  amber: t`Amber`,
  yellow: t`Yellow`,
});

type SettingsDataModelFieldSelectFormOptionRowProps = {
  className?: string;
  isDefault?: boolean;
  onChange: (value: FieldMetadataItemOption) => void;
  onRemove?: () => void;
  onSetAsDefault?: () => void;
  onRemoveAsDefault?: () => void;
  onInputEnter?: () => void;
  option: FieldMetadataItemOption;
  isNewRow?: boolean;
  fieldIsNullable?: boolean;
};

export const SettingsDataModelFieldSelectFormOptionRow = ({
  className,
  isDefault,
  onChange,
  onRemove,
  onSetAsDefault,
  onRemoveAsDefault,
  onInputEnter,
  option,
  isNewRow,
  fieldIsNullable,
}: SettingsDataModelFieldSelectFormOptionRowProps) => {
  const theme = useTheme();
  const colorLabels = useColorLabels();
  const SELECT_COLOR_DROPDOWN_ID = `select-color-dropdown-${option.id}`;
  const SELECT_ACTIONS_DROPDOWN_ID = `select-actions-dropdown-${option.id}`;

  const { closeDropdown: closeColorDropdown } = useCloseDropdown();
  const { closeDropdown: closeActionsDropdown } = useCloseDropdown();

  const shouldForbidRemoveAsDefault = isDefault && !fieldIsNullable;

  const handleInputEnter = () => {
    onInputEnter?.();
  };

  return (
    <div className={clsx(styles.row, className)}>
      <span className={styles.iconGripVerticalContainer}>
        <IconGripVertical
          style={{
            minWidth: theme.icon.size.md,
          }}
          size={theme.icon.size.md}
          stroke={theme.icon.stroke.sm}
          color={theme.font.color.extraLight}
        />
      </span>
      <AdvancedSettingsWrapper animationDimension="width" hideDot>
        <div className={styles.optionInputContainer}>
          <SettingsTextInput
            instanceId={`select-option-value-${option.id}`}
            value={option.value}
            onChange={(input) =>
              onChange({
                ...option,
                value: computeOptionValueFromLabel(input),
              })
            }
            RightIcon={isDefault ? IconCheck : undefined}
            maxLength={OPTION_VALUE_MAXIMUM_LENGTH}
          />
        </div>
      </AdvancedSettingsWrapper>
      <Dropdown
        dropdownId={SELECT_COLOR_DROPDOWN_ID}
        dropdownPlacement="bottom-start"
        clickableComponent={
          <span className={styles.colorSampleContainer}>
            <ColorSample colorName={option.color} />
          </span>
        }
        dropdownComponents={
          <LegacyDropdownContent>
            <DropdownMenuItemsContainer>
              {MAIN_COLOR_NAMES.map((colorName) => (
                <ListItem
                  key={colorName}
                  onClick={() => {
                    onChange({ ...option, color: colorName });
                    closeColorDropdown(SELECT_COLOR_DROPDOWN_ID);
                  }}
                  role="option"
                  aria-selected={colorName === option.color}
                  selected={colorName === option.color}
                  indicator="check"
                  startIcon={<ColorSample colorName={colorName} />}
                >
                  {colorLabels[colorName]}
                </ListItem>
              ))}
            </DropdownMenuItemsContainer>
          </LegacyDropdownContent>
        }
      />
      <div className={styles.optionInputContainer}>
        <SettingsTextInput
          instanceId={`select-option-label-${option.id}`}
          value={option.label}
          onChange={(label) => {
            const optionNameHasBeenEdited = !(
              option.value === computeOptionValueFromLabel(option.label)
            );
            onChange({
              ...option,
              label,
              value: optionNameHasBeenEdited
                ? option.value
                : computeOptionValueFromLabel(label),
            });
          }}
          RightIcon={isDefault ? IconCheck : undefined}
          maxLength={OPTION_VALUE_MAXIMUM_LENGTH}
          onInputEnter={handleInputEnter}
          autoFocusOnMount={isNewRow}
          autoSelectOnMount={isNewRow}
        />
      </div>
      <Dropdown
        dropdownId={SELECT_ACTIONS_DROPDOWN_ID}
        dropdownPlacement="right-start"
        clickableComponent={
          <span className={styles.lightIconButtonContainer}>
            <LightIconButton
              emphasis="subtle"
              disabled={shouldForbidRemoveAsDefault}
              aria-label={t`More options`}
            >
              <IconDotsVertical />
            </LightIconButton>
          </span>
        }
        dropdownComponents={
          shouldForbidRemoveAsDefault ? null : (
            <LegacyDropdownContent>
              <DropdownMenuItemsContainer>
                {isDefault ? (
                  <ListItem
                    startIcon={<IconX />}
                    onClick={() => {
                      onRemoveAsDefault?.();
                      closeActionsDropdown(SELECT_ACTIONS_DROPDOWN_ID);
                    }}
                  >{t`Remove as default`}</ListItem>
                ) : (
                  <ListItem
                    startIcon={<IconCheck />}
                    onClick={() => {
                      onSetAsDefault?.();
                      closeActionsDropdown(SELECT_ACTIONS_DROPDOWN_ID);
                    }}
                  >{t`Set as default`}</ListItem>
                )}
                {!!onRemove && !isDefault && (
                  <ListItem
                    color="danger"
                    startIcon={<IconTrash />}
                    onClick={() => {
                      onRemove();
                      closeActionsDropdown(SELECT_ACTIONS_DROPDOWN_ID);
                    }}
                  >{t`Remove option`}</ListItem>
                )}
              </DropdownMenuItemsContainer>
            </LegacyDropdownContent>
          )
        }
      />
    </div>
  );
};
