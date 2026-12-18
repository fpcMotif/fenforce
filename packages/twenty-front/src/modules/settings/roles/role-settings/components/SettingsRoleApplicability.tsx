import { t } from '@lingui/core/macro';

import { Section } from 'twenty-ui/components';
import { IconKey, IconLego, IconUsers } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';
import { useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsRoleApplicability.module.css';
type StyledCheckboxContainerProps = ComponentProps<'div'> & {
  disabled: boolean;
};
const StyledCheckboxContainer = ({
  className,
  style,
  disabled,
  ...props
}: StyledCheckboxContainerProps) => (
  <div
    className={clsx(styles.checkboxContainer, className)}
    style={
      {
        ...style,
        '--checkbox-container-1': (({ disabled }) =>
          disabled ? 'not-allowed' : 'pointer')({ disabled, ...props } as {
          disabled: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCheckboxLabelProps = ComponentProps<'div'>;
const StyledCheckboxLabel = ({
  className,
  ...props
}: StyledCheckboxLabelProps) => (
  <div
    className={clsx(styles.checkboxLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type SettingsRoleApplicabilityValues = {
  canBeAssignedToUsers: boolean;
  canBeAssignedToAgents: boolean;
  canBeAssignedToApiKeys: boolean;
};

type SettingsRoleApplicabilityProps = {
  values: SettingsRoleApplicabilityValues;
  onApplicabilityChange: (
    key: keyof SettingsRoleApplicabilityValues,
    value: boolean,
  ) => void;
  isEditable: boolean;
};

export const SettingsRoleApplicability = ({
  values,
  onApplicabilityChange,
  isEditable,
}: SettingsRoleApplicabilityProps) => {
  const theme = useTheme();

  const options = [
    {
      key: 'canBeAssignedToUsers' as const,
      label: t`Assignable to Workspace Members`,
      Icon: IconUsers,
    },
    {
      key: 'canBeAssignedToAgents' as const,
      label: t`Assignable to Agents`,
      Icon: IconLego,
    },
    {
      key: 'canBeAssignedToApiKeys' as const,
      label: t`Assignable to API Keys`,
      Icon: IconKey,
    },
  ];
  return (
    <Section.Root>
      <Section.Header
        title={t`Applicability`}
        description={t`Control which types of entities this role can be assigned to`}
      />
      <div>
        {options.map((option) => (
          <StyledCheckboxContainer
            disabled={!isEditable}
            key={option.key}
            onClick={() =>
              isEditable &&
              onApplicabilityChange(option.key, !values[option.key])
            }
          >
            <StyledCheckboxLabel>
              <option.Icon size={theme.icon.size.sm} />
              <span>{option.label}</span>
            </StyledCheckboxLabel>
            <Checkbox
              aria-label={option.label}
              checked={values[option.key]}
              onCheckedChange={(isChecked) => {
                onApplicabilityChange(option.key, isChecked);
              }}
              disabled={!isEditable}
              onClick={(event) => event.stopPropagation()}
            />
          </StyledCheckboxContainer>
        ))}
      </div>
    </Section.Root>
  );
};
