import { clsx } from 'clsx';
import { type MouseEventHandler, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

import styles from './SettingsTextLink.module.css';

type SettingsTextLinkVariant = 'primary' | 'secondary';

type SettingsTextLinkCommonProps = {
  children: ReactNode;
  className?: string;
  title?: string;
  variant?: SettingsTextLinkVariant;
};

type SettingsTextLinkProps =
  | (SettingsTextLinkCommonProps & {
      disabled?: boolean;
      onClick?: MouseEventHandler<HTMLButtonElement>;
      to?: undefined;
    })
  | (SettingsTextLinkCommonProps & {
      disabled?: never;
      onClick?: MouseEventHandler<HTMLAnchorElement>;
      to: LinkProps['to'];
    });

export const SettingsTextLink = ({
  children,
  className,
  title,
  variant = 'primary',
  ...props
}: SettingsTextLinkProps) => {
  const textLinkClassName = clsx(
    styles.base,
    variant === 'primary' ? styles.primary : styles.secondary,
    className,
  );

  if (props.to !== undefined) {
    return (
      <Link
        className={textLinkClassName}
        onClick={props.onClick}
        title={title}
        to={props.to}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      className={textLinkClassName}
      disabled={props.disabled ?? false}
      onClick={props.onClick}
      title={title}
      type="button"
    >
      {children}
    </button>
  );
};
