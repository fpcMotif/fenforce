import { OTPInput } from 'input-otp';
import { Controller, useFormContext } from 'react-hook-form';

import { TwoFactorAuthenticationVerificationCodeDash } from '@/settings/two-factor-authentication/components/TwoFactorAuthenticationVerificationCodeDash';
import { TwoFactorAuthenticationVerificationCodeSlot } from '@/settings/two-factor-authentication/components/TwoFactorAuthenticationVerificationCodeSlot';

import styles from './TwoFactorAuthenticationVerificationForSettings.module.css';

type OTPFormValues = {
  otp: string;
};

export const TwoFactorAuthenticationVerificationForSettings = () => {
  const formContext = useFormContext<OTPFormValues>();

  return (
    <Controller
      name="otp"
      control={formContext.control}
      render={({ field: { onChange, onBlur, value } }) => (
        <OTPInput
          maxLength={6}
          onBlur={onBlur}
          onChange={onChange}
          value={value}
          autoFocus
          render={({ slots }) => (
            <div className={styles.oTPContainer}>
              {slots.slice(0, 3).map((slot, idx) => (
                <TwoFactorAuthenticationVerificationCodeSlot
                  key={idx}
                  char={slot.char}
                  placeholderChar={slot.placeholderChar}
                  isActive={slot.isActive}
                  hasFakeCaret={slot.hasFakeCaret}
                />
              ))}
              <TwoFactorAuthenticationVerificationCodeDash />
              {slots.slice(3).map((slot, idx) => (
                <TwoFactorAuthenticationVerificationCodeSlot
                  key={idx + 3}
                  char={slot.char}
                  placeholderChar={slot.placeholderChar}
                  isActive={slot.isActive}
                  hasFakeCaret={slot.hasFakeCaret}
                />
              ))}
            </div>
          )}
        />
      )}
    />
  );
};
