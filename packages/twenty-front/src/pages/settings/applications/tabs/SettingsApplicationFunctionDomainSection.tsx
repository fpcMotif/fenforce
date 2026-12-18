import { useLingui } from '@lingui/react/macro';

import { SettingsPublicDomainsListCard } from '@/settings/domains/components/SettingsPublicDomainsListCard';
import { useGetLogicFunctionHttpUrl } from '@/settings/logic-functions/hooks/useGetLogicFunctionHttpUrl';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Section } from 'twenty-ui/components';
import { IconCopy } from 'twenty-ui/icon';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './SettingsApplicationFunctionDomainSection.module.css';

export const SettingsApplicationFunctionDomainSection = ({
  applicationId,
}: {
  applicationId: string;
}) => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();
  const { functionsBaseUrl } = useGetLogicFunctionHttpUrl();

  return (
    <Section.Root>
      <Section.Header
        title={t`App URL`}
        description={t`This app's routes are served from this URL. Add a custom domain to use your own.`}
      />
      <div className={styles.content}>
        <SettingsTextInput
          instanceId="application-public-function-domain"
          value={functionsBaseUrl}
          onChange={() => {}}
          readOnly
          fullWidth
          RightIcon={IconCopy}
          onRightIconClick={() =>
            copyToClipboard(functionsBaseUrl, t`URL copied to clipboard`)
          }
        />
        <SettingsPublicDomainsListCard applicationId={applicationId} />
      </div>
    </Section.Root>
  );
};
