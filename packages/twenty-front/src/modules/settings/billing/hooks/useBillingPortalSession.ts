import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { useRedirect } from '@/domain-manager/hooks/useRedirect';
import { useDataPort } from '@/ports/data/hooks/useDataPort';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components';

export const useBillingPortalSession = (returnUrlPath: string) => {
  const { t } = useLingui();
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);
  const { redirect } = useRedirect();
  const { enqueueToast } = useToast();
  const { useBillingPortalSession: useBillingPortalSessionPort } =
    useDataPort();

  const hasSubscriptions =
    (currentWorkspace?.billingSubscriptions.length ?? 0) > 0;

  const { getBillingPortalSession, loading } = useBillingPortalSessionPort();

  const showBillingPortalSessionError = () => {
    enqueueToast({
      variant: 'error',
      children: t`Billing portal session error. Please retry or contact Twenty team`,
    });
  };

  const isBillingPortalSessionDisabled = !hasSubscriptions || loading;

  const openBillingPortal = async () => {
    if (isBillingPortalSessionDisabled) {
      return;
    }

    try {
      const { url: billingPortalSessionUrl } = await getBillingPortalSession({
        returnUrlPath,
      });

      if (!isDefined(billingPortalSessionUrl)) {
        showBillingPortalSessionError();
        return;
      }

      redirect(billingPortalSessionUrl);
    } catch {
      showBillingPortalSessionError();
    }
  };

  return {
    isBillingPortalSessionDisabled,
    openBillingPortal,
  };
};
