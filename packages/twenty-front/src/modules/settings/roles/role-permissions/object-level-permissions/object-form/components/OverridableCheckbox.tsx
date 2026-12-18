import { AnimatedRotate } from '@/settings/roles/role-permissions/object-level-permissions/object-form/components/internal/AnimatedRotate/AnimatedRotate';
import { IconReload, IconX } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';
import { useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './OverridableCheckbox.module.css';

export type OverridableCheckboxType = 'default' | 'override' | 'no_cta';
type StyledOverridableCheckboxContainerProps = ComponentProps<'div'>;
const StyledOverridableCheckboxContainer = ({
  className,
  ...props
}: StyledOverridableCheckboxContainerProps) => (
  <div
    className={clsx(styles.overridableCheckboxContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOverridableCheckboxContainerItemProps = ComponentProps<'div'>;
const StyledOverridableCheckboxContainerItem = ({
  className,
  ...props
}: StyledOverridableCheckboxContainerItemProps) => (
  <div
    className={clsx(styles.overridableCheckboxContainerItem, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledIconWrapperProps = ComponentProps<'div'> & {
  isDisabled?: boolean;
};
const StyledIconWrapper = ({
  className,
  style,
  isDisabled,
  ...props
}: StyledIconWrapperProps) => (
  <div
    className={clsx(styles.iconWrapper, className)}
    style={
      {
        ...style,
        '--icon-wrapper-1': (({ isDisabled }) =>
          isDisabled ? 'not-allowed' : 'pointer')({ isDisabled, ...props } as {
          isDisabled?: boolean;
        }),
        '--icon-wrapper-2': (({ isDisabled }) => (isDisabled ? 0.5 : 1))({
          isDisabled,
          ...props,
        } as {
          isDisabled?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export type OverridableCheckboxProps = {
  type?: OverridableCheckboxType;
  onChange: () => void;
  checked: boolean;
  disabled: boolean;
};

export const OverridableCheckbox = ({
  type = 'default',
  onChange,
  checked,
  disabled,
}: OverridableCheckboxProps) => {
  const theme = useTheme();

  return (
    <StyledOverridableCheckboxContainer>
      {type === 'default' && (
        <>
          <StyledOverridableCheckboxContainerItem>
            <Checkbox checked={true} disabled={true} />
          </StyledOverridableCheckboxContainerItem>
          <StyledOverridableCheckboxContainerItem>
            <StyledIconWrapper
              onClick={disabled ? undefined : onChange}
              isDisabled={disabled}
            >
              {!disabled && (
                <AnimatedRotate>
                  <IconX
                    size={theme.icon.size.md}
                    color={theme.font.color.secondary}
                  />
                </AnimatedRotate>
              )}
            </StyledIconWrapper>
          </StyledOverridableCheckboxContainerItem>
        </>
      )}
      {type === 'override' && (
        <>
          <StyledOverridableCheckboxContainerItem>
            <Checkbox checked={false} disabled={true} />
          </StyledOverridableCheckboxContainerItem>
          <StyledOverridableCheckboxContainerItem>
            <StyledIconWrapper
              onClick={disabled ? undefined : onChange}
              isDisabled={disabled}
            >
              <AnimatedRotate animateOnHover={!disabled}>
                <IconReload
                  size={theme.icon.size.md}
                  color={theme.color.orange8}
                />
              </AnimatedRotate>
            </StyledIconWrapper>
          </StyledOverridableCheckboxContainerItem>
        </>
      )}
      {type === 'no_cta' && (
        <StyledOverridableCheckboxContainerItem>
          <AnimatedRotate>
            <Checkbox
              checked={checked}
              disabled={disabled}
              onCheckedChange={() => onChange()}
            />
          </AnimatedRotate>
        </StyledOverridableCheckboxContainerItem>
      )}
    </StyledOverridableCheckboxContainer>
  );
};
