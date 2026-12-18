import { useThemeColorScheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './McpClientLogo.module.css';
const StyledLogoImage = ({
  className,
  style,
  isInverted,
  ...props
}: ComponentProps<'img'> & { isInverted: boolean }) => (
  <img
    className={clsx(styles.logoImage, className)}
    style={
      {
        ...style,
        '--logo-image-1': (({ isInverted }) =>
          isInverted ? 'invert(1)' : 'none')({ isInverted, ...props } as {
          isInverted: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type McpClientLogoProps = {
  invertInDarkMode?: boolean;
  src: string;
};

export const McpClientLogo = ({
  invertInDarkMode = false,
  src,
}: McpClientLogoProps) => {
  const colorScheme = useThemeColorScheme();

  return (
    <StyledLogoImage
      src={src}
      alt=""
      isInverted={invertInDarkMode && colorScheme === 'dark'}
    />
  );
};
