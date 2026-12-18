import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef } from 'react';

import styles from './SettingsCardContentBase.module.css';

type StyledCardContentProps = ComponentPropsWithoutRef<'div'> & {
  disabled?: boolean;
  alignItems?: 'center' | 'flex-start';
  fullHeight?: boolean;
};

type StyledSettingsCardContentProps = StyledCardContentProps;
export const StyledSettingsCardContent = ({
  className,
  disabled: _disabled,
  alignItems = 'center',
  fullHeight,
  ...props
}: StyledSettingsCardContentProps) => (
  <div
    className={clsx(styles.cardContent, className)}
    data-align-items={alignItems}
    data-full-height={fullHeight || undefined}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsCardIconProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsCardIcon = ({
  className,
  ...props
}: StyledSettingsCardIconProps) => (
  <div
    className={clsx(styles.cardIcon, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsCardTitleProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsCardTitle = ({
  className,
  ...props
}: StyledSettingsCardTitleProps) => (
  <div
    className={clsx(styles.cardTitle, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsCardTextContainerProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsCardTextContainer = ({
  className,
  ...props
}: StyledSettingsCardTextContainerProps) => (
  <div
    className={clsx(styles.cardTextContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsCardDescriptionProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsCardDescription = ({
  className,
  ...props
}: StyledSettingsCardDescriptionProps) => (
  <div
    className={clsx(styles.cardDescription, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsCardThirdLineProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsCardThirdLine = ({
  className,
  ...props
}: StyledSettingsCardThirdLineProps) => (
  <div
    className={clsx(styles.cardThirdLine, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
