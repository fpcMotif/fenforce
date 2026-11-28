import type { View } from '@effect/ui';
import { Subscription } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Stream } from 'effect';
import type { AccountDomainName, AccountIndustry } from '../domain/account.ts';
import { toSafeDomainHref } from '../domain/account.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';

export const formatAccountIndustry = (
  industry: AccountIndustry | null,
  t: Translator,
): string => {
  if (industry === 'services') {
    return t('Services');
  }

  if (industry === 'manufacturing') {
    return t('Manufacturing');
  }

  return t('No industry');
};

export const renderAccountDomainLink = <TMessage>(
  h: Html.H<TMessage>,
  domainName: AccountDomainName,
) => {
  const safeHref = toSafeDomainHref(domainName.primaryLinkUrl);
  const label = domainName.primaryLinkLabel.trim();

  if (safeHref === null) {
    return '—';
  }

  return h.a
    .attrs({
      href: safeHref,
      target: '_blank',
      rel: 'noopener noreferrer',
    })
    .class(sx(companiesStyles.domainLink))
    .children(label === '' ? safeHref : label);
};

export const renderDetailRow = <TMessage>(
  h: Html.H<TMessage>,
  label: string,
  value: string | View.Input<TMessage>,
  numeric = false,
  key?: string,
) => {
  const row = h.div.children(
    h.dt.class(sx(companiesStyles.detailTerm)).children(label),
    h.dd
      .class(
        sx(companiesStyles.detailValue, numeric && companiesStyles.numericCell),
      )
      .children(value),
  );

  return key === undefined ? row : row.key(key);
};

export const subscribeRecordScope = <TMessage>(
  subscriptionName: string,
  workspaceId: string,
  recordId: string,
  mapScope: (scope: {
    readonly workspaceId: string;
    readonly recordId: string;
  }) => TMessage,
) =>
  Subscription.make(subscriptionName, `${workspaceId}|${recordId}`, () =>
    Stream.succeed(mapScope({ workspaceId, recordId })),
  );

export const subscribeCompanyScope = <TMessage>(
  subscriptionName: string,
  workspaceId: string,
  companyId: string,
  mapScope: (scope: {
    readonly workspaceId: string;
    readonly companyId: string;
  }) => TMessage,
) =>
  subscribeRecordScope(
    subscriptionName,
    workspaceId,
    companyId,
    ({ recordId }) => mapScope({ workspaceId, companyId: recordId }),
  );
