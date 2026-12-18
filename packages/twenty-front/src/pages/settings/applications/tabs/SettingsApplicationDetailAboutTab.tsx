import { LazyMarkdownRenderer } from '@/ai/components/LazyMarkdownRenderer';
import {
  type DeveloperLinks,
  SettingsApplicationAboutSidebar,
} from '@/settings/applications/components/SettingsApplicationAboutSidebar';
import { SettingsApplicationScreenshotGallery } from '@/settings/applications/components/SettingsApplicationScreenshotGallery';
import { t } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';
import { getApplicationDescriptionSummary } from '~/pages/settings/applications/utils/getApplicationDescriptionSummary';

import styles from './SettingsApplicationDetailAboutTab.module.css';

type SettingsApplicationDetailAboutTabProps = {
  applicationId?: string | null;
  logoUrl?: string | null;
  displayName: string;
  description?: string;
  aboutDescription?: string;
  pricingDescription?: string;
  screenshots?: string[];
  author?: string;
  version?: string;
  installCount?: number;
  category?: string;
  developerLinks?: DeveloperLinks;
  onShare?: () => void;
};

export const SettingsApplicationDetailAboutTab = ({
  applicationId,
  logoUrl,
  displayName,
  description,
  aboutDescription,
  pricingDescription,
  screenshots,
  author,
  version,
  installCount,
  category,
  developerLinks,
  onShare,
}: SettingsApplicationDetailAboutTabProps) => {
  const hasScreenshots = isDefined(screenshots) && screenshots.length > 0;

  const descriptionSummary = getApplicationDescriptionSummary(description);

  // The sidebar shows the first paragraph of the description, so the content
  // column only renders the description itself when it holds more than that.
  const getMarkdownText = () => {
    if (isNonEmptyString(aboutDescription)) {
      return aboutDescription;
    }

    if (isNonEmptyString(description)) {
      return description.trim() === descriptionSummary
        ? undefined
        : description;
    }

    return t`No description available for this application`;
  };

  const markdownText = getMarkdownText();

  return (
    <div className={styles.contentContainer}>
      <div className={styles.sidebarColumn}>
        <SettingsApplicationAboutSidebar
          applicationId={applicationId}
          logoUrl={logoUrl}
          displayName={displayName}
          description={descriptionSummary}
          onShare={onShare}
          author={author}
          version={version}
          installCount={installCount}
          category={category}
          pricingDescription={pricingDescription}
          developerLinks={developerLinks}
        />
      </div>

      <div className={styles.mainColumn}>
        {hasScreenshots && (
          <SettingsApplicationScreenshotGallery
            screenshots={screenshots}
            displayName={displayName}
          />
        )}
        {isDefined(markdownText) && (
          <div className={styles.markdownContent}>
            <LazyMarkdownRenderer text={markdownText} noImage />
          </div>
        )}
      </div>
    </div>
  );
};
