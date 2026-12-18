import { ListItem } from 'twenty-ui/primitives/navigation';
import { type DraggableListDropResult } from '@/ui/layout/draggable-list/types/DraggableListDropResult';
import { Controller, useFormContext } from 'react-hook-form';
import { z } from 'zod';

import { type FieldMetadataItemOption } from '@/object-metadata/types/FieldMetadataItem';
import { selectOptionsSchema } from '@/object-metadata/validation-schemas/selectOptionsSchema';
import { multiSelectFieldDefaultValueSchema } from '@/object-record/record-field/ui/validation-schemas/multiSelectFieldDefaultValueSchema';
import { selectFieldDefaultValueSchema } from '@/object-record/record-field/ui/validation-schemas/selectFieldDefaultValueSchema';
import { useSelectSettingsFormInitialValues } from '@/settings/data-model/fields/forms/select/hooks/useSelectSettingsFormInitialValues';
import { convertBulkTextToOptions } from '@/settings/data-model/fields/forms/select/utils/convertBulkTextToOptions';
import { convertOptionsToBulkText } from '@/settings/data-model/fields/forms/select/utils/convertOptionsToBulkText';
import { generateNewSelectOption } from '@/settings/data-model/fields/forms/select/utils/generateNewSelectOption';
import { isSelectOptionDefaultValue } from '@/settings/data-model/utils/isSelectOptionDefaultValue';
import { DraggableItem } from '@/ui/layout/draggable-list/components/DraggableItem';
import { DraggableList } from '@/ui/layout/draggable-list/components/DraggableList';
import { FieldMetadataType } from '~/generated-metadata/graphql';
import { moveArrayItem } from '~/utils/array/moveArrayItem';
import { toSpliced } from '~/utils/array/toSpliced';
import { applySimpleQuotesToString } from '~/utils/string/applySimpleQuotesToString';

import { useFieldMetadataItemById } from '@/object-metadata/hooks/useFieldMetadataItemById';
import { AdvancedSettingsWrapper } from '@/settings/components/AdvancedSettingsWrapper';
import { TextArea } from '@/ui/input/components/TextArea';
import { Dropdown } from '@/ui/layout/dropdown/components/Dropdown';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { DropdownMenuItemsContainer } from '@/ui/layout/dropdown/components/DropdownMenuItemsContainer';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { isAdvancedModeEnabledState } from '@/ui/navigation/navigation-drawer/states/isAdvancedModeEnabledState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { t } from '@lingui/core/macro';
import {
  useEffect,
  useState,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { isDefined } from 'twenty-shared/utils';
import { LightButton, LightIconButton } from 'twenty-ui/components';
import {
  IconDotsVertical,
  IconPencil,
  IconPlus,
  IconPoint,
  IconTrash,
} from 'twenty-ui/icon';

import { Card } from 'twenty-ui/primitives/surfaces';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import { SettingsDataModelFieldSelectFormOptionRow } from './SettingsDataModelFieldSelectFormOptionRow';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldSelectForm.module.css';

export const settingsDataModelFieldSelectFormSchema = z.object({
  defaultValue: selectFieldDefaultValueSchema(),
  options: selectOptionsSchema,
});

export const settingsDataModelFieldMultiSelectFormSchema = z.object({
  defaultValue: multiSelectFieldDefaultValueSchema(),
  options: selectOptionsSchema,
});

export type SettingsDataModelFieldSelectFormValues = z.infer<
  | typeof settingsDataModelFieldSelectFormSchema
  | typeof settingsDataModelFieldMultiSelectFormSchema
>;

type SettingsDataModelFieldSelectFormProps = {
  fieldType: FieldMetadataType.SELECT | FieldMetadataType.MULTI_SELECT;
  existingFieldMetadataId: string;
  disabled?: boolean;
};
type StyledContainerWrapperProps = ComponentProps<'div'>;
const StyledContainerWrapper = ({
  className,
  ...props
}: StyledContainerWrapperProps) => (
  <div
    className={clsx(styles.containerWrapper, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionsLabelProps = ComponentProps<'div'> & {
  isAdvancedModeEnabled: boolean;
  isBulkInputMode: boolean;
};
const StyledOptionsLabel = ({
  className,
  style,
  isAdvancedModeEnabled,
  isBulkInputMode,
  ...props
}: StyledOptionsLabelProps) => (
  <div
    className={clsx(styles.optionsLabel, className)}
    style={
      {
        ...style,
        '--options-label-1': (({ isAdvancedModeEnabled, isBulkInputMode }) =>
          isAdvancedModeEnabled && !isBulkInputMode
            ? themeCssVariables.spacing[10]
            : themeCssVariables.spacing[0])({
          isAdvancedModeEnabled,
          isBulkInputMode,
          ...props,
        } as {
          isAdvancedModeEnabled: boolean;
          isBulkInputMode: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledApiKeyContainerProps = ComponentProps<'div'>;
const StyledApiKeyContainer = ({
  className,
  ...props
}: StyledApiKeyContainerProps) => (
  <div
    className={clsx(styles.apiKeyContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledApiKeyProps = ComponentProps<'span'>;
const StyledApiKey = ({ className, ...props }: StyledApiKeyProps) => (
  <span
    className={clsx(styles.apiKey, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLabelContainerProps = ComponentProps<'div'>;
const StyledLabelContainer = ({
  className,
  ...props
}: StyledLabelContainerProps) => (
  <div
    className={clsx(styles.labelContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledIconContainerProps = ComponentProps<'div'>;
const StyledIconContainer = ({
  className,
  ...props
}: StyledIconContainerProps) => (
  <div
    className={clsx(styles.iconContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledIconPointContainerProps = ComponentProps<'span'>;
const StyledIconPointContainer = ({
  className,
  ...props
}: StyledIconPointContainerProps) => (
  <span
    className={clsx(styles.iconPointContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFooterContainerProps = ComponentProps<'div'>;
const StyledFooterContainer = ({
  className,
  ...props
}: StyledFooterContainerProps) => (
  <div
    className={clsx(styles.footerContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledButtonContainerProps = ComponentProps<'div'>;
const StyledButtonContainer = ({
  className,
  ...props
}: StyledButtonContainerProps) => (
  <div
    className={clsx(styles.buttonContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionsHeaderContainerProps = ComponentProps<'div'>;
const StyledOptionsHeaderContainer = ({
  className,
  ...props
}: StyledOptionsHeaderContainerProps) => (
  <div
    className={clsx(styles.optionsHeaderContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTextAreaContainerProps = ComponentProps<'div'>;
const StyledTextAreaContainer = ({
  className,
  ...props
}: StyledTextAreaContainerProps) => (
  <div
    className={clsx(styles.textAreaContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledHelpTextProps = ComponentProps<'div'>;
const StyledHelpText = ({ className, ...props }: StyledHelpTextProps) => (
  <div
    className={clsx(styles.helpText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsDataModelFieldSelectForm = ({
  existingFieldMetadataId,
  fieldType,
  disabled = false,
}: SettingsDataModelFieldSelectFormProps) => {
  const theme = useTheme();
  const { initialDefaultValue, initialOptions } =
    useSelectSettingsFormInitialValues({
      fieldMetadataId: existingFieldMetadataId,
    });
  const { fieldMetadataItem } = useFieldMetadataItemById(
    existingFieldMetadataId,
  );
  const isNullable = fieldMetadataItem?.isNullable;

  const isAdvancedModeEnabled = useAtomStateValue(isAdvancedModeEnabledState);

  const [searchParams] = useSearchParams();

  const {
    control,
    setValue: setFormValue,
    watch: watchFormValue,
    getValues,
  } = useFormContext<SettingsDataModelFieldSelectFormValues>();

  const [hasAppliedNewOption, setHasAppliedNewOption] = useState(false);
  const [isBulkInputMode, setIsBulkInputMode] = useState(false);
  const [bulkInputText, setBulkInputText] = useState('');

  const OPTIONS_DROPDOWN_ID =
    'settings-data-model-field-select-options-dropdown';
  const { closeDropdown: closeOptionsDropdown } = useCloseDropdown();

  useEffect(() => {
    const newOptionValue = searchParams.get('newOption');

    if (isDefined(newOptionValue) && !hasAppliedNewOption) {
      const newOption = generateNewSelectOption(initialOptions, newOptionValue);

      const optionsWithNew = [...initialOptions, newOption];

      setFormValue('options', optionsWithNew, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setHasAppliedNewOption(true);
    }
  }, [searchParams, hasAppliedNewOption, initialOptions, setFormValue]);

  const handleDragEnd = (
    values: FieldMetadataItemOption[],
    result: DraggableListDropResult,
    onChange: (options: FieldMetadataItemOption[]) => void,
  ) => {
    if (!result.destination) return;

    const nextOptions = moveArrayItem(values, {
      fromIndex: result.source.index,
      toIndex: result.destination.index,
    }).map((option, index) => ({ ...option, position: index }));

    onChange(nextOptions);
  };

  const isOptionDefaultValue = (
    optionValue: FieldMetadataItemOption['value'],
  ) =>
    isSelectOptionDefaultValue(optionValue, {
      type: fieldType,
      defaultValue: watchFormValue('defaultValue'),
    });

  const handleSetOptionAsDefault = (
    optionValue: FieldMetadataItemOption['value'],
  ) => {
    if (isOptionDefaultValue(optionValue)) return;

    if (fieldType === FieldMetadataType.SELECT) {
      setFormValue('defaultValue', applySimpleQuotesToString(optionValue), {
        shouldDirty: true,
      });
      return;
    }

    const previousDefaultValue = getValues('defaultValue');

    if (
      fieldType === FieldMetadataType.MULTI_SELECT &&
      (Array.isArray(previousDefaultValue) || previousDefaultValue === null)
    ) {
      setFormValue(
        'defaultValue',
        [
          ...(previousDefaultValue ?? []),
          applySimpleQuotesToString(optionValue),
        ],
        { shouldDirty: true },
      );
    }
  };

  const handleRemoveOptionAsDefault = (
    optionValue: FieldMetadataItemOption['value'],
  ) => {
    if (!isOptionDefaultValue(optionValue)) return;

    if (fieldType === FieldMetadataType.SELECT) {
      setFormValue('defaultValue', null, { shouldDirty: true });
      return;
    }

    const previousDefaultValue = getValues('defaultValue');

    if (
      fieldType === FieldMetadataType.MULTI_SELECT &&
      (Array.isArray(previousDefaultValue) || previousDefaultValue === null)
    ) {
      const nextDefaultValue = previousDefaultValue?.filter(
        (value) => value !== applySimpleQuotesToString(optionValue),
      );
      setFormValue(
        'defaultValue',
        nextDefaultValue?.length ? nextDefaultValue : null,
        { shouldDirty: true },
      );
    }
  };

  const getOptionsWithNewOption = () => {
    const currentOptions = getValues('options');

    const newOptions = [
      ...currentOptions,
      generateNewSelectOption(currentOptions),
    ];

    return newOptions;
  };

  const handleAddOption = () => {
    const newOptions = getOptionsWithNewOption();

    setFormValue('options', newOptions, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleInputEnter = () => {
    const newOptions = getOptionsWithNewOption();

    setFormValue('options', newOptions, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return (
    <>
      <Controller
        name="defaultValue"
        control={control}
        defaultValue={initialDefaultValue}
        render={() => <></>}
      />
      <Controller
        name="options"
        control={control}
        defaultValue={initialOptions}
        render={({ field: { onChange, value: options } }) => (
          <>
            <StyledContainerWrapper>
              <Card.Content>
                <StyledOptionsHeaderContainer>
                  <StyledLabelContainer>
                    {!isBulkInputMode && (
                      <AdvancedSettingsWrapper
                        animationDimension="width"
                        hideDot
                      >
                        <StyledApiKeyContainer>
                          <StyledIconContainer>
                            <StyledIconPointContainer>
                              <IconPoint
                                size={12}
                                color={theme.color.yellow}
                                fill={theme.color.yellow}
                              />
                            </StyledIconPointContainer>
                          </StyledIconContainer>
                          <StyledApiKey>{t`API values`}</StyledApiKey>
                        </StyledApiKeyContainer>
                      </AdvancedSettingsWrapper>
                    )}
                    <StyledOptionsLabel
                      isAdvancedModeEnabled={isAdvancedModeEnabled}
                      isBulkInputMode={isBulkInputMode}
                    >
                      {t`Options`}
                    </StyledOptionsLabel>
                  </StyledLabelContainer>
                  {!disabled && (
                    <Dropdown
                      dropdownId={OPTIONS_DROPDOWN_ID}
                      clickableComponent={
                        <LightIconButton
                          emphasis="subtle"
                          aria-label={t`More options`}
                        >
                          <IconDotsVertical />
                        </LightIconButton>
                      }
                      dropdownComponents={
                        <LegacyDropdownContent
                          widthInPixels={GenericDropdownContentWidth.Narrow}
                        >
                          <DropdownMenuItemsContainer>
                            <ListItem
                              startIcon={<IconPencil />}
                              onClick={() => {
                                if (!isBulkInputMode) {
                                  setBulkInputText(
                                    convertOptionsToBulkText(options),
                                  );
                                }
                                setIsBulkInputMode(
                                  (currentInputMode) => !currentInputMode,
                                );
                                closeOptionsDropdown(OPTIONS_DROPDOWN_ID);
                              }}
                            >
                              {isBulkInputMode ? t`Single edit` : t`Bulk edit`}
                            </ListItem>
                            <ListItem
                              color="danger"
                              startIcon={<IconTrash />}
                              onClick={() => {
                                onChange([]);
                                closeOptionsDropdown(OPTIONS_DROPDOWN_ID);
                              }}
                            >{t`Remove all`}</ListItem>
                          </DropdownMenuItemsContainer>
                        </LegacyDropdownContent>
                      }
                    />
                  )}
                </StyledOptionsHeaderContainer>

                {isBulkInputMode ? (
                  <StyledTextAreaContainer>
                    <TextArea
                      textAreaId="bulk-options-input"
                      placeholder={t`Enter one option per line`}
                      value={bulkInputText}
                      onChange={(nextOptionAsText) => {
                        if (disabled) {
                          return;
                        }

                        const nextOptions = convertBulkTextToOptions(
                          nextOptionAsText,
                          options,
                        );

                        onChange(nextOptions);
                        setBulkInputText(nextOptionAsText);
                      }}
                      minRows={5}
                      maxRows={15}
                      disabled={disabled}
                    />
                    <StyledHelpText>
                      {t`Enter one option per line. Each line will become a new option.`}
                    </StyledHelpText>
                  </StyledTextAreaContainer>
                ) : (
                  <>
                    <DraggableList
                      onDragEnd={(result) =>
                        !disabled
                          ? handleDragEnd(options, result, onChange)
                          : undefined
                      }
                      draggableItems={
                        <>
                          {options.map((option, index) => (
                            <DraggableItem
                              key={option.id}
                              draggableId={option.id}
                              index={index}
                              itemComponent={
                                <SettingsDataModelFieldSelectFormOptionRow
                                  key={option.id}
                                  option={option}
                                  isNewRow={index === options.length - 1}
                                  onChange={(nextOption) => {
                                    if (disabled) {
                                      return;
                                    }
                                    const nextOptions = toSpliced(
                                      options,
                                      index,
                                      1,
                                      nextOption,
                                    );
                                    onChange(nextOptions);

                                    if (
                                      nextOption.value !== option.value &&
                                      isOptionDefaultValue(option.value)
                                    ) {
                                      handleRemoveOptionAsDefault(option.value);
                                      handleSetOptionAsDefault(
                                        nextOption.value,
                                      );
                                    }
                                  }}
                                  onRemove={() => {
                                    if (disabled) {
                                      return;
                                    }
                                    const nextOptions = toSpliced(
                                      options,
                                      index,
                                      1,
                                    ).map((option, nextOptionIndex) => ({
                                      ...option,
                                      position: nextOptionIndex,
                                    }));
                                    onChange(nextOptions);
                                  }}
                                  isDefault={isOptionDefaultValue(option.value)}
                                  fieldIsNullable={!!isNullable}
                                  onSetAsDefault={() => {
                                    if (disabled) {
                                      return;
                                    }
                                    handleSetOptionAsDefault(option.value);
                                  }}
                                  onRemoveAsDefault={() => {
                                    if (disabled) {
                                      return;
                                    }
                                    handleRemoveOptionAsDefault(option.value);
                                  }}
                                  onInputEnter={() => {
                                    if (disabled) {
                                      return;
                                    }
                                    handleInputEnter();
                                  }}
                                />
                              }
                            />
                          ))}
                        </>
                      }
                    />
                  </>
                )}
              </Card.Content>
            </StyledContainerWrapper>
            {!disabled && !isBulkInputMode && (
              <StyledFooterContainer>
                <Card.Footer>
                  <StyledButtonContainer>
                    <LightButton
                      startIcon={<IconPlus />}
                      onClick={handleAddOption}
                    >{t`Add option`}</LightButton>
                  </StyledButtonContainer>
                </Card.Footer>
              </StyledFooterContainer>
            )}
          </>
        )}
      />
    </>
  );
};
