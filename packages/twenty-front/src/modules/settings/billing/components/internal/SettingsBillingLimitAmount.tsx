import { IconCoins } from 'twenty-ui/icon';

import styles from './SettingsBillingLimitAmount.module.css';

const CREDITS_UNIT_ICON_SIZE = 12;

type SettingsBillingLimitAmountProps = {
  text: string;
  isCreditsMeter: boolean;
};

export const SettingsBillingLimitAmount = ({
  text,
  isCreditsMeter,
}: SettingsBillingLimitAmountProps) => (
  <span className={styles.amount}>
    {text}
    {isCreditsMeter && <IconCoins size={CREDITS_UNIT_ICON_SIZE} />}
  </span>
);
