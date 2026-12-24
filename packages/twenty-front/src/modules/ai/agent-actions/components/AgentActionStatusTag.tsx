import { useLingui } from '@lingui/react/macro';
import { Status } from 'twenty-ui/primitives/data-display';

type AgentActionStatusTagProps = {
  status: string;
};

export const AgentActionStatusTag = ({ status }: AgentActionStatusTagProps) => {
  const { t } = useLingui();

  switch (status) {
    case 'AWAITING_APPROVAL':
      return <Status color="orange">{t`Waiting for you`}</Status>;
    case 'APPROVED':
      return <Status color="blue">{t`Approved, not run yet`}</Status>;
    case 'EXECUTING':
      return <Status color="blue">{t`Started, result unknown`}</Status>;
    case 'SUCCEEDED':
      return <Status color="green">{t`Done`}</Status>;
    case 'FAILED':
      return <Status color="red">{t`Failed`}</Status>;
    case 'REJECTED':
      return <Status color="red">{t`Rejected`}</Status>;
    default:
      return <Status color="gray">{t`Expired`}</Status>;
  }
};
