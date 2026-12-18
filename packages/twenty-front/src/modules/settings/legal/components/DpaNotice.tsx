import { Info } from 'twenty-ui/components';

import styles from './DpaNotice.module.css';

type DpaNoticeProps = {
  text: string;
};

export const DpaNotice = ({ text }: DpaNoticeProps) => (
  <div className={styles.fullWidthInfo}>
    <Info accent="danger" text={text} />
  </div>
);
