import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldRelationPreviewImageCard.module.css';
const StyledRelationImage = ({
  className,
  style,
  flip,
  isMobile,
  ...props
}: ComponentProps<'img'> & {
  flip?: boolean;
  isMobile: boolean;
}) => (
  <img
    className={clsx(styles.relationImage, className)}
    style={
      {
        ...style,
        '--relation-image-1': (({ flip, isMobile }) => {
          let transform = '';
          if (isMobile) {
            transform += 'rotate(90deg) ';
          }
          if (flip === true) {
            transform += 'scaleX(-1)';
          }
          return transform.trim();
        })({ flip, isMobile, ...props } as {
          flip?: boolean;
          isMobile: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsDataModelRelationPreviewImage = ({
  isMobile,
  flip,
  src,
  alt,
}: {
  isMobile: boolean;
  flip?: boolean;
  src: string;
  alt: string;
}) => {
  return (
    <StyledRelationImage isMobile={isMobile} flip={flip} src={src} alt={alt} />
  );
};
