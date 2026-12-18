import { Separator } from '@/settings/components/Separator';
import {
  StyledSettingsCardContent,
  StyledSettingsCardDescription,
  StyledSettingsCardIcon,
  StyledSettingsCardTextContainer,
  StyledSettingsCardTitle,
} from '@/settings/components/SettingsOptions/SettingsCardContentBase';
import { SettingsOptionIconCustomizer } from '@/settings/components/SettingsOptions/SettingsOptionIconCustomizer';
import { isDefined } from 'twenty-shared/utils';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { type IconComponent } from 'twenty-ui/icon';
import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsOptionCardContentSelect.module.css';

type SettingsOptionCardContentSelectProps = {
  Icon?: IconComponent;
  LeftComponent?: React.ReactNode;
  title: React.ReactNode;
  description?: string;
  divider?: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
};
type StyledSelectContainerProps = ComponentProps<'div'>;
const StyledSelectContainer = ({
  className,
  ...props
}: StyledSelectContainerProps) => (
  <div
    className={clsx(styles.selectContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSelectRowProps = ComponentProps<typeof StyledSettingsCardContent>;
const StyledSelectRow = ({ className, ...props }: StyledSelectRowProps) => (
  <StyledSettingsCardContent
    className={clsx(styles.selectRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSelectTextProps = ComponentProps<
  typeof StyledSettingsCardTextContainer
>;
const StyledSelectText = ({ className, ...props }: StyledSelectTextProps) => (
  <StyledSettingsCardTextContainer
    className={clsx(styles.selectText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsOptionCardContentSelect = ({
  Icon,
  LeftComponent,
  title,
  description,
  divider,
  disabled = false,
  children,
}: SettingsOptionCardContentSelectProps) => {
  return (
    <>
      <StyledSelectRow disabled={disabled}>
        {(isDefined(LeftComponent) || isDefined(Icon)) && (
          <StyledSettingsCardIcon>
            {LeftComponent ??
              (Icon && <SettingsOptionIconCustomizer Icon={Icon} />)}
          </StyledSettingsCardIcon>
        )}
        <StyledSelectText>
          <StyledSettingsCardTitle>{title}</StyledSettingsCardTitle>
          {description && (
            <StyledSettingsCardDescription>
              <OverflowingTextWithTooltip text={description} />
            </StyledSettingsCardDescription>
          )}
        </StyledSelectText>
        <StyledSelectContainer>{children}</StyledSelectContainer>
      </StyledSelectRow>
      {divider && <Separator />}
    </>
  );
};
