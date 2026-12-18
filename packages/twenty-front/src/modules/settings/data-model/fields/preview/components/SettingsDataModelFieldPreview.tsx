import { useLabelIdentifierFieldMetadataItem } from '@/object-metadata/hooks/useLabelIdentifierFieldMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { FieldDisplay } from '@/object-record/record-field/ui/components/FieldDisplay';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { BooleanFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/BooleanFieldInput';
import { RatingFieldInput } from '@/object-record/record-field/ui/meta-types/input/components/RatingFieldInput';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { SettingsDataModelLabelIdentifierPreviewContextWrapper } from '@/settings/data-model/fields/preview/components/SettingsDataModelLabelIdentifierPreviewContextWrapper';
import { SettingsDataModelSetFieldValueEffect } from '@/settings/data-model/fields/preview/components/SettingsDataModelSetFieldValueEffect';
import { SettingsDataModelSetLabelIdentifierRecordEffect } from '@/settings/data-model/fields/preview/components/SettingsDataModelSetLabelIdentifierRecordEffect';
import { useFieldPreviewValue } from '@/settings/data-model/fields/preview/hooks/useFieldPreviewValue';
import { useIcons } from 'twenty-ui/icon';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import { FieldMetadataType } from '~/generated-metadata/graphql';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldPreview.module.css';

type SettingsDataModelFieldPreviewProps = {
  fieldMetadataItem: Pick<
    FieldMetadataItem,
    'name' | 'icon' | 'label' | 'type' | 'defaultValue' | 'options' | 'settings'
  >;
  objectNameSingular: string;
  shrink?: boolean;
  withFieldLabel?: boolean;
};
type StyledFieldPreviewProps = ComponentProps<'div'> & { shrink?: boolean };
const StyledFieldPreview = ({
  className,
  style,
  shrink,
  ...props
}: StyledFieldPreviewProps) => (
  <div
    className={clsx(styles.fieldPreview, className)}
    style={
      {
        ...style,
        '--field-preview-1': (({ shrink }) =>
          shrink ? themeCssVariables.spacing[1] : themeCssVariables.spacing[2])(
          { shrink, ...props } as { shrink?: boolean },
        ),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFieldLabelProps = ComponentProps<'div'>;
const StyledFieldLabel = ({ className, ...props }: StyledFieldLabelProps) => (
  <div
    className={clsx(styles.fieldLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsDataModelFieldPreview = ({
  fieldMetadataItem,
  objectNameSingular,
  shrink,
  withFieldLabel = true,
}: SettingsDataModelFieldPreviewProps) => {
  const { labelIdentifierFieldMetadataItem } =
    useLabelIdentifierFieldMetadataItem({
      objectNameSingular: objectNameSingular,
    });

  const theme = useTheme();
  const { getIcon } = useIcons();
  const FieldIcon = getIcon(fieldMetadataItem.icon);

  const isLabelIdentifier =
    labelIdentifierFieldMetadataItem?.name === fieldMetadataItem.name;

  const fieldName = fieldMetadataItem.name;
  const fieldType = fieldMetadataItem.type;

  const recordId = `${objectNameSingular}-${fieldName}-${fieldType}-preview`;

  const fieldPreviewValue = useFieldPreviewValue({
    fieldMetadataItem,
    skip: isLabelIdentifier,
  });

  const metadata = {
    fieldName,
    objectMetadataNameSingular: objectNameSingular,
    options: fieldMetadataItem.options ?? [],
    settings: fieldMetadataItem.settings,
  };

  return (
    <>
      <SettingsDataModelLabelIdentifierPreviewContextWrapper
        objectNameSingular={objectNameSingular}
        labelIdentifierFieldMetadataItem={labelIdentifierFieldMetadataItem}
      >
        <RecordFieldComponentInstanceContext.Provider
          value={{
            instanceId: 'record-field-component-instance-id',
          }}
        >
          {isLabelIdentifier ? (
            <SettingsDataModelSetLabelIdentifierRecordEffect
              objectNameSingular={objectNameSingular}
              recordId={recordId}
            />
          ) : (
            <SettingsDataModelSetFieldValueEffect
              recordId={recordId}
              gqlFieldName={fieldMetadataItem.name ?? ''}
              value={fieldPreviewValue}
            />
          )}
          <StyledFieldPreview shrink={shrink}>
            {!!withFieldLabel && (
              <StyledFieldLabel>
                <FieldIcon
                  size={theme.icon.size.md}
                  stroke={theme.icon.stroke.sm}
                />
                {fieldMetadataItem.label}:
              </StyledFieldLabel>
            )}
            <FieldContext.Provider
              value={{
                recordId,
                isLabelIdentifier,
                fieldDefinition: {
                  type: fieldMetadataItem.type,
                  iconName: 'FieldIcon',
                  fieldMetadataId: '',
                  label: fieldMetadataItem.label,
                  metadata,
                  defaultValue: fieldMetadataItem.defaultValue,
                },
                isRecordFieldReadOnly:
                  fieldMetadataItem.type === FieldMetadataType.BOOLEAN ||
                  fieldMetadataItem.type === FieldMetadataType.RATING
                    ? true
                    : false,
                disableChipClick: true,
              }}
            >
              {fieldMetadataItem.type === FieldMetadataType.BOOLEAN ? (
                <BooleanFieldInput />
              ) : fieldMetadataItem.type === FieldMetadataType.RATING ? (
                <RatingFieldInput />
              ) : (
                <FieldDisplay />
              )}
            </FieldContext.Provider>
          </StyledFieldPreview>
        </RecordFieldComponentInstanceContext.Provider>
      </SettingsDataModelLabelIdentifierPreviewContextWrapper>
    </>
  );
};
