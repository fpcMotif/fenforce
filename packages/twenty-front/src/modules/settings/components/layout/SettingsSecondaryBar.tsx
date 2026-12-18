import { type ReactNode } from 'react';

import styles from './SettingsSecondaryBar.module.css';

export const SettingsSecondaryBar = ({ children }: { children: ReactNode }) => (
  <div className={styles.secondaryBar}>{children}</div>
);
