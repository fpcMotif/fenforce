import { t } from '@lingui/core/macro';

import { Tag, type TagColor } from 'twenty-ui/primitives/data-display';
import { IconHelpCircle } from 'twenty-ui/icon';

import { SettingsAdminChatAskQuestionsQuestion } from '@/settings/admin-panel/components/SettingsAdminChatAskQuestionsQuestion';
import { SettingsAdminChatToolCallPart } from '@/settings/admin-panel/components/SettingsAdminChatToolCallPart';
import { type AdminAskQuestionsResult } from '@/settings/admin-panel/types/AdminAskQuestionsResult';
import { type AdminChatThreadMessagePart } from '@/settings/admin-panel/types/AdminChatThreadMessagePart';

import styles from './SettingsAdminChatAskQuestionsPart.module.css';

type SettingsAdminChatAskQuestionsPartProps = {
  part: AdminChatThreadMessagePart;
  result: AdminAskQuestionsResult;
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'answered':
      return t`Answered`;
    case 'skipped':
      return t`Skipped`;
    case 'pending':
      return t`Unanswered`;
    default:
      return status;
  }
};

const getStatusTagColor = (status: string): TagColor => {
  switch (status) {
    case 'answered':
      return 'green';
    case 'skipped':
      return 'gray';
    case 'pending':
      return 'orange';
    default:
      return 'gray';
  }
};

export const SettingsAdminChatAskQuestionsPart = ({
  part,
  result,
}: SettingsAdminChatAskQuestionsPartProps) => (
  <div className={styles.container}>
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <IconHelpCircle size={14} />
        {t`Questions`}
        <div className={styles.statusTag}>
          <Tag color={getStatusTagColor(result.status)}>
            {getStatusLabel(result.status)}
          </Tag>
        </div>
      </div>
      {result.questions.map((question, questionIndex) => (
        <SettingsAdminChatAskQuestionsQuestion
          key={questionIndex}
          question={question}
          answer={result.answers?.find(
            (answer) => answer.questionIndex === questionIndex,
          )}
        />
      ))}
    </div>
    <SettingsAdminChatToolCallPart part={part} />
  </div>
);
