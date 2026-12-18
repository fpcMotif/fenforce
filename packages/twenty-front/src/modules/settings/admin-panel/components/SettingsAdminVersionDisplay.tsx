import { t } from '@lingui/core/macro';

import styles from './SettingsAdminVersionDisplay.module.css';

type SettingsAdminVersionDisplayProps = {
  version: string | undefined | null;
  loading: boolean;
  noVersionMessage: string;
};

export const SettingsAdminVersionDisplay = ({
  version,
  loading,
  noVersionMessage,
}: SettingsAdminVersionDisplayProps) => {
  if (loading) {
    return <span className={styles.span}>{t`Loading...`}</span>;
  }

  if (!version) {
    return <span className={styles.span}>{noVersionMessage}</span>;
  }

  return (
    <a
      className={styles.actionLink}
      href={`https://hub.docker.com/r/twentycrm/twenty/tags?name=${version}`}
      target="_blank"
      rel="noreferrer"
    >
      {version}
    </a>
  );
};
