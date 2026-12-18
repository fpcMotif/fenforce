import { type IconComponentProps } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './ModelsDevProviderLogo.module.css';

type ModelsDevProviderLogoProps = {
  logoUrl: string;
} & Pick<IconComponentProps, 'className' | 'size' | 'style'>;

const resolvePixelSize = (
  size: IconComponentProps['size'] | undefined,
): number => {
  if (typeof size === 'number') {
    return size;
  }
  if (typeof size === 'string') {
    const parsed = parseInt(size, 10);

    return Number.isNaN(parsed) ? 16 : parsed;
  }

  return 16;
};

export const ModelsDevProviderLogo = ({
  logoUrl,
  size,
  className,
  style,
}: ModelsDevProviderLogoProps) => {
  const theme = useTheme();
  const pixelSize = resolvePixelSize(size);
  const isLightTheme = theme.name === 'light';

  return (
    <img
      alt=""
      className={clsx(styles.logo, className)}
      height={pixelSize}
      src={logoUrl}
      style={{
        ...style,
        filter: isLightTheme ? 'none' : 'invert(1)',
      }}
      width={pixelSize}
    />
  );
};
