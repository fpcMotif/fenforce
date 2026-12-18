import { t } from '@lingui/core/macro';
import { Fragment } from 'react';

import { LightCopyIconButton } from '@/object-record/record-field/ui/components/LightCopyIconButton';
import ModelContextProtocolLogo from '@/settings/mcp-and-apis/assets/model-context-protocol-logo.svg?react';
import { SettingsMcpSetupCard } from '@/settings/mcp-and-apis/components/SettingsMcpSetupCard';
import { buildMcpSetupCategories } from '@/settings/mcp-and-apis/utils/buildMcpSetupCategories';
import {
  buildMcpConfig,
  buildMcpServerUrl,
  isHttpsUrl,
} from '@/settings/mcp-and-apis/utils/mcpSetup';
import { Section } from 'twenty-ui/components';
import { CodeEditor, CodeEditorHeader } from 'twenty-ui/components/code-editor';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

import styles from './SettingsMcpSetup.module.css';

export const SettingsMcpSetup = () => {
  const mcpServerUrl = buildMcpServerUrl(REACT_APP_SERVER_BASE_URL);
  const mcpConfig = buildMcpConfig(mcpServerUrl);
  const categories = buildMcpSetupCategories({
    isHttpsInstallLinkEnabled: isHttpsUrl(mcpServerUrl),
    mcpServerUrl,
  });

  return (
    <div className={styles.mcpSetupContainer}>
      {categories.map((category) => (
        <Fragment key={category.title}>
          <Section.Root>
            <Section.Header
              title={category.title}
              description={category.description}
            />
            <div className={styles.cardsGrid}>
              {category.cards.map((card) => (
                <SettingsMcpSetupCard key={card.title} card={card} />
              ))}
            </div>
          </Section.Root>

          {category.showManualConfigurationAfter && (
            <Section.Root>
              <Section.Header
                title={t`Manual configuration`}
                description={t`Access your workspace data from your favorite MCP client like Claude, Codex or Cursor.`}
              />
              <CodeEditorHeader
                leftNodes={[
                  <div
                    className={styles.mcpEditorHeaderTitle}
                    key="mcp-editor-header-title"
                  >
                    <ModelContextProtocolLogo
                      className={styles.mcpIcon}
                      aria-hidden
                    />
                    <span>{t`MCP client configuration`}</span>
                  </div>,
                ]}
                rightNodes={[
                  <LightCopyIconButton
                    key="mcp-config-copy-button"
                    copyText={mcpConfig}
                  />,
                ]}
              />
              <CodeEditor
                value={mcpConfig}
                language="json"
                variant="with-header"
                contentPadding="comfortable"
                autoHeight
                options={{
                  readOnly: true,
                  domReadOnly: true,
                  lineNumbers: 'off',
                  lineNumbersMinChars: 0,
                  folding: false,
                  glyphMargin: false,
                  scrollBeyondLastLine: false,
                  renderLineHighlight: 'none',
                  wordWrap: 'on',
                }}
              />
            </Section.Root>
          )}
        </Fragment>
      ))}
    </div>
  );
};
