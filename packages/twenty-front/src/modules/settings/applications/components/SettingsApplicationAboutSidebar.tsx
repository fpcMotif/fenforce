import { AppChip } from '@/applications/components/AppChip';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getInstallCountEstimate } from '@/settings/applications/utils/getInstallCountEstimate';
import { plural, t } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { isDefined, isSafeUrl } from 'twenty-shared/utils';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import {
  IconAlertTriangle,
  IconBrandNpm,
  type IconComponent,
  IconCurrencyDollar,
  IconDownload,
  IconLink,
  IconMail,
  IconShare2,
  IconTag,
  IconUserCircle,
  IconVersions,
  IconWorld,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsApplicationAboutSidebar.module.css';

export type DeveloperLinks = {
  websiteUrl?: string;
  termsUrl?: string;
  emailSupport?: string;
  issueReportUrl?: string;
  sourcePackageUrl?: string;
};

type SettingsApplicationAboutSidebarProps = {
  applicationId?: string | null;
  logoUrl?: string | null;
  displayName: string;
  description?: string;
  onShare?: () => void;
  author?: string;
  version?: string;
  installCount?: number;
  category?: string;
  pricingDescription?: string;
  developerLinks?: DeveloperLinks;
};

type AboutRow = {
  Icon: IconComponent;
  label: string;
  tooltip?: string;
};

type ResourceLink = AboutRow & {
  href: string;
};

const isResourceLinkUrl = (url: string | undefined): url is string =>
  isNonEmptyString(url) && isSafeUrl(url);

export const SettingsApplicationAboutSidebar = ({
  applicationId,
  logoUrl,
  displayName,
  description,
  onShare,
  author,
  version,
  installCount,
  category,
  pricingDescription,
  developerLinks,
}: SettingsApplicationAboutSidebarProps) => {
  const theme = useTheme();
  const { formatNumber } = useNumberFormat();

  const getInstallCountRows = (): AboutRow[] => {
    if (!isDefined(installCount) || installCount <= 0) {
      return [];
    }

    const exactInstallCountLabel = plural(installCount, {
      one: `${formatNumber(installCount)} install`,
      other: `${formatNumber(installCount)} installs`,
    });
    const installCountEstimate = getInstallCountEstimate(installCount);

    if (!isDefined(installCountEstimate)) {
      return [{ Icon: IconDownload, label: exactInstallCountLabel }];
    }

    const estimatedInstallCount = formatNumber(installCountEstimate);

    return [
      {
        Icon: IconDownload,
        label: t`+${estimatedInstallCount} installs`,
        tooltip: exactInstallCountLabel,
      },
    ];
  };

  const aboutRows: AboutRow[] = [
    ...(isNonEmptyString(author)
      ? [{ Icon: IconUserCircle, label: t`by ${author}` }]
      : []),
    ...(isNonEmptyString(version)
      ? [{ Icon: IconVersions, label: version }]
      : []),
    ...getInstallCountRows(),
    ...(isNonEmptyString(category) ? [{ Icon: IconTag, label: category }] : []),
    ...(isNonEmptyString(pricingDescription)
      ? [{ Icon: IconCurrencyDollar, label: pricingDescription }]
      : []),
  ];

  const {
    websiteUrl,
    termsUrl,
    emailSupport,
    issueReportUrl,
    sourcePackageUrl,
  } = developerLinks ?? {};

  const resourceLinks: ResourceLink[] = [
    ...(isResourceLinkUrl(websiteUrl)
      ? [{ Icon: IconWorld, label: t`Website`, href: websiteUrl }]
      : []),
    ...(isResourceLinkUrl(termsUrl)
      ? [{ Icon: IconLink, label: t`Terms / Privacy`, href: termsUrl }]
      : []),
    ...(isNonEmptyString(emailSupport)
      ? [
          {
            Icon: IconMail,
            label: t`Email support`,
            href: `mailto:${emailSupport}`,
          },
        ]
      : []),
    ...(isResourceLinkUrl(issueReportUrl)
      ? [
          {
            Icon: IconAlertTriangle,
            label: t`Report an issue`,
            href: issueReportUrl,
          },
        ]
      : []),
    ...(isResourceLinkUrl(sourcePackageUrl)
      ? [{ Icon: IconBrandNpm, label: t`Npm package`, href: sourcePackageUrl }]
      : []),
  ];

  return (
    <div className={styles.sidebar}>
      <div className={styles.header}>
        <AppChip
          applicationId={applicationId}
          logoUrl={logoUrl}
          fallbackApplicationData={{ name: displayName }}
          size="xl"
          chipOnly
        />
        <div className={styles.identity}>
          <div className={styles.name}>
            <OverflowingTextWithTooltip text={displayName} />
          </div>
          {isNonEmptyString(description) && (
            <div className={styles.description}>{description}</div>
          )}
        </div>
        {isDefined(onShare) && (
          <Button
            startIcon={<IconShare2 />}
            variant="outline"
            size="sm"
            onClick={onShare}
          >{t`Share`}</Button>
        )}
      </div>

      {aboutRows.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionLabel}>{t`About`}</div>
          {aboutRows.map(({ Icon, label, tooltip }) => (
            <div className={styles.row} key={label}>
              <div className={styles.rowIcon}>
                <Icon size={theme.icon.size.sm} />
              </div>
              <OverflowingTextWithTooltip
                text={label}
                tooltipContent={tooltip}
                alwaysShowTooltip={isDefined(tooltip)}
              />
            </div>
          ))}
        </div>
      )}

      {resourceLinks.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionLabel}>{t`Resources`}</div>
          {resourceLinks.map(({ Icon, label, href }) => (
            <a
              className={styles.resourceLink}
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className={styles.rowIcon}>
                <Icon size={theme.icon.size.sm} />
              </div>
              <OverflowingTextWithTooltip text={label} />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
