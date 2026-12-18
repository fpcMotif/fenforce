import { type SlotProps } from 'input-otp';
import { themeCssVariables } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './TwoFactorAuthenticationVerificationCodeSlot.module.css';
type StyledSlotProps = ComponentProps<'div'> & { isActive: boolean };
const StyledSlot = ({
  className,
  style,
  isActive,
  ...props
}: StyledSlotProps) => (
  <div
    className={clsx(styles.slot, className)}
    style={
      {
        ...style,
        '--slot-1': (({ isActive }) =>
          isActive
            ? themeCssVariables.border.color.strong
            : themeCssVariables.border.color.medium)({ isActive, ...props } as {
          isActive: boolean;
        }),
        '--slot-2': (({ isActive }) => (isActive ? 'solid' : 'none'))({
          isActive,
          ...props,
        } as { isActive: boolean }),
        '--slot-3': (({ isActive }) => (isActive ? '1px' : '0'))({
          isActive,
          ...props,
        } as { isActive: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCaretContainerProps = ComponentProps<'div'>;
const StyledCaretContainer = ({
  className,
  ...props
}: StyledCaretContainerProps) => (
  <div
    className={clsx(styles.caretContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPlaceholderCharProps = ComponentProps<'div'>;
const StyledPlaceholderChar = ({
  className,
  ...props
}: StyledPlaceholderCharProps) => (
  <div
    className={clsx(styles.placeholderChar, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledInputCharProps = ComponentProps<'div'>;
const StyledInputChar = ({ className, ...props }: StyledInputCharProps) => (
  <div
    className={clsx(styles.inputChar, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCaretProps = ComponentProps<'div'>;
const StyledCaret = ({ className, ...props }: StyledCaretProps) => (
  <div
    className={clsx(styles.caret, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type TwoFactorAuthenticationVerificationCodeSlotProps = SlotProps;

export const TwoFactorAuthenticationVerificationCodeSlot = ({
  char,
  hasFakeCaret,
  isActive,
  placeholderChar,
}: TwoFactorAuthenticationVerificationCodeSlotProps) => {
  return (
    <StyledSlot isActive={isActive}>
      {char ? (
        <StyledInputChar>{char}</StyledInputChar>
      ) : (
        <StyledPlaceholderChar>{placeholderChar ?? 'X'}</StyledPlaceholderChar>
      )}
      {hasFakeCaret && (
        <StyledCaretContainer>
          <StyledCaret />
        </StyledCaretContainer>
      )}
    </StyledSlot>
  );
};
