import {
  TitleInput,
  type TitleInputProps,
} from '@/ui/input/components/TitleInput';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsEditableTitle.module.css';

export type SettingsEditableTitleProps = TitleInputProps;

export const SettingsEditableTitle = (props: SettingsEditableTitleProps) => (
  <div className={styles.titleInputContainer}>
    <TitleInput
      // oxlint-disable-next-line react/jsx-props-no-spreading
      {...props}
      sizeVariant={props.sizeVariant ?? 'sm'}
      textColor={props.textColor ?? themeCssVariables.font.color.primary}
    />
  </div>
);
