import { SubTitle } from '@/auth/components/SubTitle';
import { Title } from '@/auth/components/Title';
import { SubscriptionBenefit } from '@/settings/billing/components/SubscriptionBenefit';
import { ENTERPRISE_CHECKOUT_SESSION } from '@/settings/enterprise/graphql/queries/enterpriseCheckoutSession';
import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { useApolloClient } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { CardPicker, MainButton, useToast } from 'twenty-ui/components';
import { Loader } from 'twenty-ui/primitives/feedback';
import { RadioGroup } from 'twenty-ui/primitives/input';
import { Dialog } from 'twenty-ui/primitives/surfaces';

import styles from './EnterprisePlanModal.module.css';

export const ENTERPRISE_PLAN_MODAL_ID = 'enterprise-plan-modal';

type BillingInterval = 'monthly' | 'yearly';

const MONTHLY_PRICE = 25;
const YEARLY_PRICE = 19;

export const EnterprisePlanModal = () => {
  const { t } = useLingui();
  const { closeDialog } = useDialog();
  const { enqueueToast } = useToast();
  const [selectedInterval, setSelectedInterval] =
    useState<BillingInterval>('monthly');
  const [isLoading, setIsLoading] = useState(false);
  const client = useApolloClient();

  const benefits = [
    t`SSO (SAML / OIDC)`,
    t`Row-level security`,
    t`Audit logs`,
    t`Advanced Encryption`,
    t`Custom AI Models`,
  ];

  const price = selectedInterval === 'monthly' ? MONTHLY_PRICE : YEARLY_PRICE;
  const priceUnit =
    selectedInterval === 'monthly'
      ? t`seat / month`
      : t`seat / month - billed yearly`;

  const handleContinue = async () => {
    setIsLoading(true);

    try {
      const { data } = await client.query<{
        enterpriseCheckoutSession: string | null;
      }>({
        query: ENTERPRISE_CHECKOUT_SESSION,
        variables: { billingInterval: selectedInterval },
      });

      const checkoutUrl = data?.enterpriseCheckoutSession;

      if (checkoutUrl !== null && checkoutUrl !== undefined) {
        window.open(checkoutUrl, '_blank', 'noopener');
        closeDialog(ENTERPRISE_PLAN_MODAL_ID);
      } else {
        enqueueToast({
          variant: 'error',
          children: t`Could not open Stripe. Please contact support.`,
        });
      }
    } catch {
      enqueueToast({ variant: 'error', children: t`Error opening Stripe` });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DialogInstance dialogId={ENTERPRISE_PLAN_MODAL_ID} dismissible>
      {({ container, backdrop, viewportProps, onKeyDown }) => (
        <Dialog.Popup
          aria-label={t`Get Organization`}
          {...{ container, backdrop, viewportProps, onKeyDown }}
          size="md"
          style={{ padding: 0 }}
        >
          <Dialog.Body
            style={{
              display: 'flex',
              flex: '1 1 0%',
              flexDirection: 'column',
              padding: 'var(--t-spacing-10)',
              alignItems: 'center',
            }}
          >
            <Title noMarginTop>{t`Get Organization`}</Title>
            <SubTitle>{t`Enjoy a 30-day free trial`}</SubTitle>

            <div className={styles.subscriptionContainer}>
              <div className={styles.priceContainer}>
                <span className={styles.price}>{`$${price}`}</span>
                <span className={styles.priceUnit}>{priceUnit}</span>
              </div>
              <div className={styles.benefitsContainer}>
                {benefits.map((benefit) => (
                  <SubscriptionBenefit key={benefit}>
                    {benefit}
                  </SubscriptionBenefit>
                ))}
              </div>
            </div>

            <RadioGroup
              render={<div className={styles.intervalContainer} />}
              aria-label={t`Billing interval`}
              value={selectedInterval}
              onValueChange={setSelectedInterval}
            >
              <CardPicker value="monthly">
                <div className={styles.intervalCardContent}>
                  <div className={styles.intervalTitle}>{t`Monthly`}</div>
                  <div
                    className={styles.intervalSubtitle}
                  >{`$${MONTHLY_PRICE} / ${t`seat / month`}`}</div>
                </div>
              </CardPicker>
              <CardPicker value="yearly">
                <div className={styles.intervalCardContent}>
                  <div className={styles.intervalTitle}>{t`Yearly`}</div>
                  <div
                    className={styles.intervalSubtitle}
                  >{`$${YEARLY_PRICE} / ${t`seat / month`}`}</div>
                </div>
              </CardPicker>
            </RadioGroup>

            <MainButton
              className={styles.checkoutButton}
              onClick={handleContinue}
              startIcon={isLoading && <Loader />}
              disabled={isLoading}
            >{t`Continue`}</MainButton>
          </Dialog.Body>
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};
