import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { useLingui } from '@lingui/react/macro';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { Section, useToast } from 'twenty-ui/components';
import { IconCheck, IconPencil, IconX } from 'twenty-ui/icon';
import { Button, ButtonGroup } from 'twenty-ui/primitives/input';

import styles from './ConfigVariableEdit.module.css';

const RESET_VARIABLE_MODAL_ID =
  'reset-application-registration-config-variable-modal';

type ConfigVariableEditProps = {
  title: string;
  description?: string;
  input: React.ReactNode;
  isEditing: boolean;
  setIsEditing: Dispatch<SetStateAction<boolean>>;
  isSaveDisabled?: boolean;
  canOpenCancelModal?: boolean;
  onSave?: () => Promise<void>;
  onCancel: () => void;
  onEdit?: () => void;
  onConfirmReset?: () => Promise<void>;
  editDisabled?: boolean;
  helpContent?: React.ReactNode;
};

export const ConfigVariableEdit = ({
  title,
  description,
  input,
  isEditing,
  setIsEditing,
  canOpenCancelModal,
  isSaveDisabled = false,
  onSave,
  onCancel,
  onEdit,
  onConfirmReset,
  editDisabled = false,
  helpContent,
}: ConfigVariableEditProps) => {
  const { t } = useLingui();

  const { openDialog } = useDialog();

  const { enqueueToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    try {
      setIsSubmitting(true);
      await onSave?.();
      enqueueToast({
        variant: 'success',
        children: t`Variable ${title} updated`,
      });
    } catch {
      enqueueToast({ variant: 'error', children: t`Error updating variable` });
    } finally {
      setIsSubmitting(false);
      setIsEditing(false);
    }
  };

  const handleConfirmReset = async () => {
    try {
      setIsSubmitting(true);
      await onConfirmReset?.();
      enqueueToast({
        variant: 'success',
        children: t`Variable ${title} reset`,
      });
    } catch {
      enqueueToast({ variant: 'error', children: t`Error resetting variable` });
    } finally {
      setIsSubmitting(false);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    if (canOpenCancelModal) {
      openDialog(RESET_VARIABLE_MODAL_ID);
      return;
    }

    onCancel?.();

    setIsEditing(false);
  };

  const handleEdit = () => {
    onEdit?.();
    setIsEditing(true);
  };

  return (
    <SettingsPageContainer>
      <Section.Root>
        <Section.Header
          className={styles.sectionHeader}
          title={title}
          description={description}
          level={3}
          size="lg"
          descriptionLineClamp={2}
        />
      </Section.Root>

      <Section.Root>
        <div className={styles.row}>
          {input}
          {!isEditing ? (
            <Button
              startIcon={<IconPencil />}
              aria-label={t`Edit`}
              onClick={handleEdit}
              type="button"
              disabled={editDisabled}
              variant="outline"
            />
          ) : (
            <ButtonGroup
              className={styles.buttonContainer}
              aria-label={t`Edit variable`}
            >
              <Button
                startIcon={<IconCheck />}
                aria-label={t`Save`}
                type={'button'}
                onClick={handleSave}
                disabled={isSaveDisabled || isSubmitting}
                variant="outline"
              />
              <Button
                startIcon={<IconX />}
                aria-label={t`Cancel`}
                onClick={handleCancel}
                type="button"
                disabled={isSubmitting}
                variant="outline"
              />
            </ButtonGroup>
          )}
          <ConfirmationDialog
            dialogId={RESET_VARIABLE_MODAL_ID}
            title={t`Reset variable`}
            subtitle={t`Are you sure you want to reset this variable?`}
            onConfirmClick={handleConfirmReset}
            confirmButtonText={t`Reset`}
            confirmButtonColor="danger"
          />
        </div>
        {helpContent}
      </Section.Root>
    </SettingsPageContainer>
  );
};
