import { t } from '@lingui/core/macro';

import { isNonEmptyString } from '@sniptt/guards';
import { type AskQuestionAnswer, type AskQuestionItem } from 'twenty-shared/ai';
import { isDefined } from 'twenty-shared/utils';
import { Tag } from 'twenty-ui/primitives/data-display';
import { IconCheck } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { TextWithChatReferences } from '@/ai/components/TextWithChatReferences';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAdminChatAskQuestionsQuestion.module.css';

type SettingsAdminChatAskQuestionsQuestionProps = {
  question: AskQuestionItem;
  answer: AskQuestionAnswer | undefined;
};
type StyledContainerProps = ComponentProps<'div'>;
const StyledContainer = ({ className, ...props }: StyledContainerProps) => (
  <div
    className={clsx(styles.container, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledHeaderRowProps = ComponentProps<'div'>;
const StyledHeaderRow = ({ className, ...props }: StyledHeaderRowProps) => (
  <div
    className={clsx(styles.headerRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMultiSelectHintProps = ComponentProps<'span'>;
const StyledMultiSelectHint = ({
  className,
  ...props
}: StyledMultiSelectHintProps) => (
  <span
    className={clsx(styles.multiSelectHint, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledQuestionTextProps = ComponentProps<'p'>;
const StyledQuestionText = ({
  className,
  ...props
}: StyledQuestionTextProps) => (
  <p
    className={clsx(styles.questionText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionsListProps = ComponentProps<'div'>;
const StyledOptionsList = ({ className, ...props }: StyledOptionsListProps) => (
  <div
    className={clsx(styles.optionsList, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionRowProps = ComponentProps<'div'> & { isSelected: boolean };
const StyledOptionRow = ({
  className,
  style,
  isSelected,
  ...props
}: StyledOptionRowProps) => (
  <div
    className={clsx(styles.optionRow, className)}
    style={
      {
        ...style,
        '--option-row-1': (({ isSelected }) =>
          isSelected
            ? themeCssVariables.background.transparent.light
            : 'transparent')({ isSelected, ...props } as {
          isSelected: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionLabelRowProps = ComponentProps<'div'>;
const StyledOptionLabelRow = ({
  className,
  ...props
}: StyledOptionLabelRowProps) => (
  <div
    className={clsx(styles.optionLabelRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledRecommendedProps = ComponentProps<'span'>;
const StyledRecommended = ({ className, ...props }: StyledRecommendedProps) => (
  <span
    className={clsx(styles.recommended, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOptionDescriptionProps = ComponentProps<'span'>;
const StyledOptionDescription = ({
  className,
  ...props
}: StyledOptionDescriptionProps) => (
  <span
    className={clsx(styles.optionDescription, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAdminChatAskQuestionsQuestion = ({
  question,
  answer,
}: SettingsAdminChatAskQuestionsQuestionProps) => {
  const selectedOptionIndices = new Set(answer?.selectedOptionIndices ?? []);
  const freeText = answer?.freeText ?? '';

  return (
    <StyledContainer>
      <StyledHeaderRow>
        {isNonEmptyString(question.header) && (
          <Tag color="transparent" variant="outline">
            {question.header}
          </Tag>
        )}
        {question.allowMultiSelect === true && (
          <StyledMultiSelectHint>{t`Multiple answers`}</StyledMultiSelectHint>
        )}
      </StyledHeaderRow>
      <StyledQuestionText>
        <TextWithChatReferences text={question.question} />
      </StyledQuestionText>
      <StyledOptionsList>
        {question.options.map((option, optionIndex) => {
          const isSelected = selectedOptionIndices.has(optionIndex);

          return (
            <StyledOptionRow key={optionIndex} isSelected={isSelected}>
              <StyledOptionLabelRow>
                {isSelected && <IconCheck size={14} />}
                <TextWithChatReferences text={option.label} />
                {option.isRecommended === true && (
                  <StyledRecommended>· {t`Recommended`}</StyledRecommended>
                )}
              </StyledOptionLabelRow>
              {isDefined(option.description) && (
                <StyledOptionDescription>
                  <TextWithChatReferences text={option.description} />
                </StyledOptionDescription>
              )}
            </StyledOptionRow>
          );
        })}
        {isNonEmptyString(freeText) && (
          <StyledOptionRow isSelected>
            <StyledOptionLabelRow>
              <IconCheck size={14} />
              {t`Other`}
            </StyledOptionLabelRow>
            <StyledOptionDescription>
              <TextWithChatReferences text={freeText} />
            </StyledOptionDescription>
          </StyledOptionRow>
        )}
      </StyledOptionsList>
    </StyledContainer>
  );
};
