import { ApplicationDisplay } from '@/applications/components/ApplicationDisplay';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { getDocumentationUrl } from '@/support/utils/getDocumentationUrl';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useLazyQuery, useMutation } from '@apollo/client/react';
import { i18n } from '@lingui/core';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { Callout, Section, useToast } from 'twenty-ui/components';
import { IconBrandGithub, IconRefresh, IconSearch } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import {
  FindClaimableApplicationRegistrationDocument,
  GithubClaimAuthorizationUrlDocument,
  PermissionFlagType,
  SyncMarketplaceCatalogDocument,
} from '~/generated-metadata/graphql';
import { getClaimErrorContent } from '~/pages/settings/applications/utils/getClaimErrorContent';

import styles from './SettingsClaimApplicationSection.module.css';

export const CLAIM_ERROR_CODE_SEARCH_PARAM = 'claimErrorCode';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SettingsClaimApplicationSection = () => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();

  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const claimErrorCode = searchParams.get(CLAIM_ERROR_CODE_SEARCH_PARAM);

  const [lookupValue, setLookupValue] = useState('');
  const [notFound, setNotFound] = useState(false);

  const dismissClaimError = () => {
    const nextSearchParams = new URLSearchParams(searchParams);

    nextSearchParams.delete(CLAIM_ERROR_CODE_SEARCH_PARAM);

    navigate(
      { search: nextSearchParams.toString(), hash: location.hash },
      { replace: true },
    );
  };

  const claimError = isDefined(claimErrorCode)
    ? getClaimErrorContent(claimErrorCode)
    : null;

  const canSyncCatalog = useHasPermissionFlag(
    PermissionFlagType.MARKETPLACE_APPS,
  );

  const [runLookup, { data: lookupData, loading: isLookingUp }] = useLazyQuery(
    FindClaimableApplicationRegistrationDocument,
    { fetchPolicy: 'network-only' },
  );

  const [getGithubAuthorizationUrl, { loading: isRedirectingToGithub }] =
    useLazyQuery(GithubClaimAuthorizationUrlDocument, {
      fetchPolicy: 'network-only',
    });

  const [syncCatalog, { loading: isSyncing }] = useMutation(
    SyncMarketplaceCatalogDocument,
  );

  const registration = lookupData?.findClaimableApplicationRegistration ?? null;

  const handleLookup = async () => {
    const trimmed = lookupValue.trim();

    if (trimmed.length === 0) {
      return;
    }

    setNotFound(false);

    const variables = UUID_REGEX.test(trimmed)
      ? { universalIdentifier: trimmed }
      : { sourcePackage: trimmed };

    try {
      const result = await runLookup({ variables });

      if (!isDefined(result.data?.findClaimableApplicationRegistration)) {
        setNotFound(true);
      }
    } catch (error) {
      enqueueToast({
        variant: 'error',
        children:
          error instanceof Error ? error.message : t`Could not run the lookup`,
      });
    }
  };

  const handleClaimWithGithub = async () => {
    if (!isDefined(registration)) {
      return;
    }

    try {
      const result = await getGithubAuthorizationUrl({
        variables: { applicationRegistrationId: registration.id },
      });

      const authorizationUrl = result.data?.githubClaimAuthorizationUrl;

      if (!isDefined(authorizationUrl)) {
        throw new Error(result.error?.message ?? 'Missing authorization URL');
      }

      window.location.href = authorizationUrl;
    } catch (error) {
      enqueueToast({
        variant: 'error',
        children:
          error instanceof Error
            ? error.message
            : t`Could not start the GitHub claim`,
      });
    }
  };

  const handleSync = async () => {
    try {
      await syncCatalog();
      enqueueToast({
        variant: 'success',
        children: t`Catalog sync started. Try your lookup again in a moment.`,
      });
    } catch (error) {
      enqueueToast({
        variant: 'error',
        children:
          error instanceof Error
            ? error.message
            : t`Could not sync the catalog`,
      });
    }
  };

  const renderCardTitle = (app: {
    universalIdentifier: string;
    name: string;
    logoUrl?: string | null;
  }) => (
    <Link
      className={styles.resultTitleLink}
      to={getSettingsPath(SettingsPath.AvailableApplicationDetail, {
        availableApplicationId: app.universalIdentifier,
      })}
    >
      <ApplicationDisplay
        application={{ name: app.name, logoUrl: app.logoUrl }}
      />
    </Link>
  );

  return (
    <Section.Root>
      <Section.Header
        title={t`Claim an application`}
        description={t`Take ownership of an app you published to npm. Enter its exact package name (or universal identifier) to find it.`}
      />
      {isDefined(claimError) && (
        <div className={styles.calloutContainer}>
          <Callout
            variant="error"
            title={t`Could not claim this application`}
            description={i18n._(claimError.message)}
            action={{
              label: t`Read documentation`,
              onClick: () =>
                window.open(
                  getDocumentationUrl({
                    locale: currentWorkspaceMember?.locale,
                    path: claimError.docPath,
                  }),
                  '_blank',
                ),
            }}
            isClosable
            onClose={dismissClaimError}
          />
        </div>
      )}
      <div className={styles.row}>
        <div className={styles.inputContainer}>
          <SettingsTextInput
            instanceId="claim-application-lookup"
            value={lookupValue}
            onChange={setLookupValue}
            placeholder={t`e.g. my-twenty-app`}
            fullWidth
            label={t`Package name or universal identifier`}
          />
        </div>
        <Button
          startIcon={<IconSearch />}
          onClick={handleLookup}
          disabled={isLookingUp || lookupValue.trim().length === 0}
        >{t`Look up`}</Button>
        {canSyncCatalog && (
          <Button
            startIcon={<IconRefresh />}
            onClick={handleSync}
            disabled={isSyncing}
            variant="outline"
          >{t`Sync catalog`}</Button>
        )}
      </div>

      {notFound && (
        <div className={styles.resultCard}>
          <div className={styles.hint}>
            {t`No application found. If you just published it to npm with the "twenty-app" keyword, sync the catalog and try again.`}
          </div>
        </div>
      )}

      {isDefined(registration) && registration.isOwned && (
        <div className={styles.resultCard}>
          {renderCardTitle(registration)}
          <div
            className={styles.hint}
          >{t`This application has already been claimed.`}</div>
        </div>
      )}

      {isDefined(registration) && !registration.isOwned && (
        <div className={styles.resultCard}>
          {renderCardTitle(registration)}
          {isDefined(registration.description) && (
            <div className={styles.hint}>{registration.description}</div>
          )}
          <div className={styles.hint}>
            {t`Ownership is verified through npm trusted publishing: the package must be published from GitHub Actions with provenance. Sign in with a GitHub account that owns the publishing account or organization — when the package is published by an organization, grant this app access to it on GitHub's authorization screen.`}
          </div>
          <div className={styles.row}>
            <Button
              startIcon={<IconBrandGithub />}
              onClick={handleClaimWithGithub}
              disabled={isRedirectingToGithub}
              variant="solid"
              color="accent"
            >{t`Claim with GitHub`}</Button>
          </div>
        </div>
      )}
    </Section.Root>
  );
};
