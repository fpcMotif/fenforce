import { useConvexPaginatedQuery } from '@convex-dev/react-query';
import { useLingui } from '@lingui/react/macro';
import * as stylex from '@stylexjs/stylex';
import { useState, type FormEvent } from 'react';
import { MainButton } from 'twenty-ui/components';

import { api } from '../../../../../deployments/convex/convex/_generated/api';
import type { Id } from '../../../../../deployments/convex/convex/_generated/dataModel';
import { convexPreviewStyles } from './convexPreviewStyles';

export type CompanyFormValues = {
  name: string;
  domainName: string;
  accountOwnerId: Id<'workspaceMembers'> | null;
};

type CompanyFormProps = {
  workspaceId: Id<'workspaces'>;
  initialValues?: CompanyFormValues;
  onSave: (values: CompanyFormValues) => Promise<void>;
  onCancel: () => void;
};

export const CompanyForm = ({
  workspaceId,
  initialValues,
  onSave,
  onCancel,
}: CompanyFormProps) => {
  const { t } = useLingui();
  const [name, setName] = useState(initialValues?.name ?? '');
  const [domainName, setDomainName] = useState(initialValues?.domainName ?? '');
  const [accountOwnerId, setAccountOwnerId] =
    useState<Id<'workspaceMembers'> | null>(
      initialValues?.accountOwnerId ?? null,
    );
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);
  const members = useConvexPaginatedQuery(
    api.workspaces.listMembers,
    { workspaceId },
    { initialNumItems: 50 },
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setHasError(false);

    try {
      await onSave({
        name: name.trim(),
        domainName: domainName.trim(),
        accountOwnerId,
      });
    } catch {
      setHasError(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      className={stylex.props(convexPreviewStyles.form).className}
      onSubmit={submit}
    >
      <label className={stylex.props(convexPreviewStyles.formLabel).className}>
        <span>{t`Name`}</span>
        <input
          className={stylex.props(convexPreviewStyles.formField).className}
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={255}
          required
          autoFocus
        />
      </label>
      <label className={stylex.props(convexPreviewStyles.formLabel).className}>
        <span>{t`Domain Name`}</span>
        <input
          className={stylex.props(convexPreviewStyles.formField).className}
          name="domainName"
          value={domainName}
          onChange={(event) => setDomainName(event.target.value)}
          placeholder="example.com"
        />
      </label>
      <label className={stylex.props(convexPreviewStyles.formLabel).className}>
        <span>{t`Account Owner`}</span>
        <select
          className={stylex.props(convexPreviewStyles.formField).className}
          name="accountOwnerId"
          value={accountOwnerId ?? ''}
          onChange={(event) =>
            setAccountOwnerId(
              event.target.value === ''
                ? null
                : (event.target.value as Id<'workspaceMembers'>),
            )
          }
          disabled={members.status === 'LoadingFirstPage'}
        >
          <option value="">{t`No owner`}</option>
          {members.results.map((member) => (
            <option key={member.memberId} value={member.memberId}>
              {member.displayName}
            </option>
          ))}
        </select>
      </label>
      {members.status === 'CanLoadMore' && (
        <button
          type="button"
          className={
            stylex.props(
              convexPreviewStyles.textButton,
              convexPreviewStyles.leftLink,
            ).className
          }
          onClick={() => members.loadMore(50)}
        >
          {t`Load more members`}
        </button>
      )}
      {hasError && (
        <p
          className={stylex.props(convexPreviewStyles.formError).className}
          role="alert"
        >
          {t`Unable to save this company. Check the details and try again.`}
        </p>
      )}
      <div className={stylex.props(convexPreviewStyles.formActions).className}>
        <button
          type="button"
          className={
            stylex.props(convexPreviewStyles.secondaryButton).className
          }
          onClick={onCancel}
        >
          {t`Cancel`}
        </button>
        <MainButton type="submit" loading={isSaving}>
          {initialValues ? t`Save changes` : t`Create company`}
        </MainButton>
      </div>
    </form>
  );
};
