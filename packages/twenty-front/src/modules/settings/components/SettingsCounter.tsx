import { t } from '@lingui/core/macro';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { IconMinus, IconPlus } from 'twenty-ui/icon';
import { IconButton } from 'twenty-ui/components';
import { themeCssVariables } from 'twenty-ui/theme';
import { castAsNumberOrNull } from '~/utils/cast-as-number-or-null';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsCounter.module.css';

type SettingsCounterProps = {
  value: number;
  onChange: (value: number) => void;
  minValue?: number;
  maxValue?: number;
  disabled?: boolean;
  showButtons?: boolean;
};
type StyledCounterContainerProps = ComponentProps<'div'> & {
  showButtons: boolean;
};
const StyledCounterContainer = ({
  className,
  style,
  showButtons,
  ...props
}: StyledCounterContainerProps) => (
  <div
    className={clsx(styles.counterContainer, className)}
    style={
      {
        ...style,
        '--counter-container-1': (({ showButtons }) =>
          showButtons
            ? themeCssVariables.spacing[30]
            : themeCssVariables.spacing[16])({ showButtons, ...props } as {
          showButtons: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTextInputContainerProps = ComponentProps<'div'>;
const StyledTextInputContainer = ({
  className,
  ...props
}: StyledTextInputContainerProps) => (
  <div
    className={clsx(styles.textInputContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsCounter = ({
  value,
  onChange,
  minValue = 0,
  maxValue,
  disabled = false,
  showButtons = true,
}: SettingsCounterProps) => {
  const handleIncrementCounter = () => {
    if (maxValue === undefined || value < maxValue) {
      onChange(value + 1);
    }
  };

  const handleDecrementCounter = () => {
    if (value > minValue) {
      onChange(value - 1);
    }
  };

  const handleTextInputChange = (value: string) => {
    const castedNumber = castAsNumberOrNull(value);
    if (castedNumber === null) {
      onChange(minValue);
      return;
    }

    if (castedNumber < minValue) {
      return;
    }

    if (maxValue !== undefined && castedNumber > maxValue) {
      onChange(maxValue);
      return;
    }
    onChange(castedNumber);
  };

  return (
    <StyledCounterContainer showButtons={showButtons}>
      {showButtons && (
        <IconButton
          aria-label={t`Decrease value`}
          size="sm"
          variant="outline"
          onClick={handleDecrementCounter}
          disabled={disabled}
        >
          <IconMinus />
        </IconButton>
      )}
      <StyledTextInputContainer>
        <SettingsTextInput
          instanceId="settings-counter-input"
          name="counter"
          fullWidth
          value={value.toString()}
          onChange={handleTextInputChange}
          disabled={disabled}
        />
      </StyledTextInputContainer>
      {showButtons && (
        <IconButton
          aria-label={t`Increase value`}
          size="sm"
          variant="outline"
          onClick={handleIncrementCounter}
          disabled={disabled}
        >
          <IconPlus />
        </IconButton>
      )}
    </StyledCounterContainer>
  );
};
