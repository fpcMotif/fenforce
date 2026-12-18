import { Separator } from '@/settings/components/Separator';
import {
  StyledSettingsCardDescription,
  StyledSettingsCardIcon,
  StyledSettingsCardTextContainer,
  StyledSettingsCardTitle,
} from '@/settings/components/SettingsOptions/SettingsCardContentBase';
import { SettingsOptionIconCustomizer } from '@/settings/components/SettingsOptions/SettingsOptionIconCustomizer';
import { useId, type ComponentProps, type CSSProperties } from 'react';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { type IconComponent } from 'twenty-ui/icon';
import { Switch } from 'twenty-ui/primitives/input';
import { clsx } from 'clsx';

import styles from './SettingsOptionCardContentSwitch.module.css';
type StyledSwitchProps = ComponentProps<typeof Switch>;
const StyledSwitch = ({ className, ...props }: StyledSwitchProps) => (
  <Switch
    className={clsx(styles.switch, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSettingsCardSwitchContentProps = ComponentProps<'div'> & {
  disabled?: boolean;
};
const StyledSettingsCardSwitchContent = ({
  className,
  style,
  disabled,
  ...props
}: StyledSettingsCardSwitchContentProps) => (
  <div
    className={clsx(styles.settingsCardSwitchContent, className)}
    style={
      {
        ...style,
        '--settings-card-switch-content-1': (({ disabled }) =>
          disabled ? 'default' : 'pointer')({ disabled, ...props } as {
          disabled?: boolean;
        }),
        '--settings-card-switch-content-2': (({ disabled }) =>
          disabled ? 'none' : 'auto')({ disabled, ...props } as {
          disabled?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSettingsCardSwitchButtonContainerProps = ComponentProps<'span'>;
const StyledSettingsCardSwitchButtonContainer = ({
  className,
  ...props
}: StyledSettingsCardSwitchButtonContainerProps) => (
  <span
    className={clsx(styles.settingsCardSwitchButtonContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSettingsCardSwitchCoverProps = ComponentProps<'span'>;
const StyledSettingsCardSwitchCover = ({
  className,
  ...props
}: StyledSettingsCardSwitchCoverProps) => (
  <span
    className={clsx(styles.settingsCardSwitchCover, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type SettingsOptionCardContentSwitchProps = {
  Icon?: IconComponent;
  title: React.ReactNode;
  description?: string;
  divider?: boolean;
  disabled?: boolean;
  advancedMode?: boolean;
  switchCentered?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export const SettingsOptionCardContentSwitch = ({
  Icon,
  title,
  description,
  divider,
  disabled = false,
  advancedMode = false,
  switchCentered = true,
  checked,
  onChange,
}: SettingsOptionCardContentSwitchProps) => {
  const switchId = useId();

  return (
    <>
      <StyledSettingsCardSwitchContent disabled={disabled}>
        {Icon && (
          <StyledSettingsCardIcon>
            <SettingsOptionIconCustomizer Icon={Icon} />
          </StyledSettingsCardIcon>
        )}
        <StyledSettingsCardTextContainer>
          <StyledSettingsCardTitle>
            <label htmlFor={switchId}>
              {title}
              <StyledSettingsCardSwitchCover />
            </label>
          </StyledSettingsCardTitle>
          {description && (
            <StyledSettingsCardDescription>
              <OverflowingTextWithTooltip text={description} />
            </StyledSettingsCardDescription>
          )}
        </StyledSettingsCardTextContainer>
        <StyledSettingsCardSwitchButtonContainer>
          <StyledSwitch
            id={switchId}
            checked={checked}
            onCheckedChange={onChange}
            disabled={disabled}
            size="sm"
            data-advanced-mode={advancedMode || undefined}
            data-centered={switchCentered || undefined}
          />
        </StyledSettingsCardSwitchButtonContainer>
      </StyledSettingsCardSwitchContent>
      {divider && <Separator />}
    </>
  );
};
