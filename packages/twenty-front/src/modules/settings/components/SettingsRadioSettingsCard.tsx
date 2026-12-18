import { type MessageDescriptor } from '@lingui/core';
import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Radio, RadioGroup } from 'twenty-ui/primitives/input';
import { Card } from 'twenty-ui/primitives/surfaces';

import styles from './SettingsRadioSettingsCard.module.css';

type SettingsRadioSettingsCardProps<Option extends { value: string }> = {
  name: string;
  onChange: (nextValue: Option['value']) => void;
  options: Option[];
  value: Option['value'];
};

export const SettingsRadioSettingsCard = <
  Option extends {
    cardMedia: ReactNode;
    description: MessageDescriptor;
    title: MessageDescriptor;
    value: string;
    cardContentExpanded?: ReactNode;
  },
>({
  name,
  onChange,
  options,
  value,
}: SettingsRadioSettingsCardProps<Option>) => {
  const groupId = useId();
  const { i18n } = useLingui();

  return (
    <RadioGroup
      name={name}
      value={value}
      onValueChange={onChange}
      onKeyDown={(event) => {
        if (
          !(event.target instanceof HTMLElement) ||
          event.target.getAttribute('role') !== 'radio'
        ) {
          event.preventBaseUIHandler();
        }
      }}
    >
      <Card.Root fullWidth rounded>
        {options.map((option, index) => {
          const isSelected = value === option.value;

          return (
            <div className={styles.cardContentContainer} key={option.value}>
              <Card.Content divider={index < options.length - 1}>
                <label className={styles.optionHeader}>
                  {option.cardMedia}
                  <div className={styles.textContainer}>
                    <div
                      className={styles.title}
                      id={`${groupId}-${index}-title`}
                    >
                      {i18n._(option.title)}
                    </div>
                    <div
                      className={styles.description}
                      id={`${groupId}-${index}-description`}
                    >
                      {i18n._(option.description)}
                    </div>
                  </div>
                  <span className={styles.radioContainer}>
                    <Radio
                      aria-labelledby={`${groupId}-${index}-title`}
                      aria-describedby={`${groupId}-${index}-description`}
                      value={option.value}
                    />
                  </span>
                </label>
                {isDefined(option.cardContentExpanded) && isSelected && (
                  <div className={styles.expandedContent}>
                    {option.cardContentExpanded}
                  </div>
                )}
              </Card.Content>
            </div>
          );
        })}
      </Card.Root>
    </RadioGroup>
  );
};
