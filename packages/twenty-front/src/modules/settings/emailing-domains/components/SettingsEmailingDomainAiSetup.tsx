import { useLingui } from '@lingui/react/macro';
import { useState, type ComponentProps } from 'react';
import { IconX } from 'twenty-ui/icon';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import ClaudeLogo from '@/settings/mcp-and-apis/assets/mcp-clients/claude-color.png';
import CursorLogo from '@/settings/mcp-and-apis/assets/mcp-clients/cursor.svg';
import GeminiCliLogo from '@/settings/mcp-and-apis/assets/mcp-clients/gemini-cli.svg';
import OpenAiLogo from '@/settings/mcp-and-apis/assets/mcp-clients/openai.svg';
import { McpClientLogo } from '@/settings/mcp-and-apis/components/McpClientLogo';
import { buildEmailingDomainAiSetupPrompt } from '@/settings/emailing-domains/utils/buildEmailingDomainAiSetupPrompt';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { clsx } from 'clsx';

import styles from './SettingsEmailingDomainAiSetup.module.css';

type SettingsEmailingDomainAiSetupProps = {
  domain: string;
  records: {
    type: string;
    key: string;
    value: string;
    priority?: number | null;
  }[];
};
type StyledContainerProps = ComponentProps<'div'>;
const StyledContainer = ({ className, ...props }: StyledContainerProps) => (
  <div
    className={clsx(styles.container, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPromptButtonProps = ComponentProps<'button'>;
const StyledPromptButton = ({
  className,
  ...props
}: StyledPromptButtonProps) => (
  <button
    className={clsx(styles.promptButton, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledButtonLabelProps = ComponentProps<'span'>;
const StyledButtonLabel = ({ className, ...props }: StyledButtonLabelProps) => (
  <span
    className={clsx(styles.buttonLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLogosProps = ComponentProps<'span'>;
const StyledLogos = ({ className, ...props }: StyledLogosProps) => (
  <span
    className={clsx(styles.logos, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLogoProps = ComponentProps<'span'>;
const StyledLogo = ({ className, ...props }: StyledLogoProps) => (
  <span
    className={clsx(styles.logo, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledDismissButtonProps = ComponentProps<'button'>;
const StyledDismissButton = ({
  className,
  ...props
}: StyledDismissButtonProps) => (
  <button
    className={clsx(styles.dismissButton, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsEmailingDomainAiSetup = ({
  domain,
  records,
}: SettingsEmailingDomainAiSetupProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { copyToClipboard } = useCopyToClipboard();
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) {
    return null;
  }

  const handleCopy = () => {
    copyToClipboard(buildEmailingDomainAiSetupPrompt({ domain, records }));
  };

  return (
    <StyledContainer>
      <Tooltip
        content={t`Copies a Cloudflare setup prompt for your AI coding tool`}
        maxWidth="440px"
      >
        <StyledPromptButton type="button" onClick={handleCopy}>
          <StyledButtonLabel>{t`Set up DNS with AI`}</StyledButtonLabel>
          <StyledLogos aria-hidden="true">
            <StyledLogo>
              <McpClientLogo src={ClaudeLogo} />
            </StyledLogo>
            <StyledLogo>
              <McpClientLogo src={OpenAiLogo} invertInDarkMode />
            </StyledLogo>
            <StyledLogo>
              <McpClientLogo src={CursorLogo} invertInDarkMode />
            </StyledLogo>
            <StyledLogo>
              <McpClientLogo src={GeminiCliLogo} />
            </StyledLogo>
          </StyledLogos>
        </StyledPromptButton>
      </Tooltip>
      <StyledDismissButton
        type="button"
        aria-label={t`Dismiss AI setup prompt`}
        onClick={() => setIsDismissed(true)}
      >
        <IconX size={theme.icon.size.sm} />
      </StyledDismissButton>
    </StyledContainer>
  );
};
