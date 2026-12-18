import { RestPlaygroundSchemaFetchEffect } from '@/settings/mcp-and-apis/components/RestPlaygroundSchemaFetchEffect';
import {
  isPlaygroundApiKeyFresh,
  playgroundApiKeyState,
} from '@/settings/mcp-and-apis/states/playgroundApiKeyState';
import { type PlaygroundSchemas } from '@/settings/mcp-and-apis/types/PlaygroundSchemas';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useState, lazy, Suspense, type ComponentProps } from 'react';
import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { REACT_APP_SERVER_BASE_URL } from '~/config';
import { useTheme, useThemeColorScheme } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './RestPlayground.module.css';
type StyledContainerProps = ComponentProps<'div'>;
const StyledContainer = ({ className, ...props }: StyledContainerProps) => (
  <div
    className={clsx(styles.container, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const ApiReferenceReact = lazy(() =>
  import('@scalar/api-reference-react').then((module) => {
    import('@scalar/api-reference-react/style.css');
    return {
      default: module.ApiReferenceReact,
    };
  }),
);

type RestPlaygroundProps = {
  onError(): void;
  schema: PlaygroundSchemas;
};

export const RestPlayground = ({ onError, schema }: RestPlaygroundProps) => {
  const theme = useTheme();
  const colorScheme = useThemeColorScheme();
  const playgroundApiKey = useAtomStateValue(playgroundApiKeyState);
  const [specContent, setSpecContent] = useState<object | null>(null);

  if (!isPlaygroundApiKeyFresh(playgroundApiKey)) {
    onError();
    return null;
  }

  const fallback = (
    <SkeletonTheme
      baseColor={theme.background.tertiary}
      highlightColor={theme.background.transparent.lighter}
      borderRadius={4}
    >
      <Skeleton width="100%" height="100%" />
    </SkeletonTheme>
  );

  return (
    <StyledContainer>
      <RestPlaygroundSchemaFetchEffect
        schema={schema}
        apiKey={playgroundApiKey.token}
        onSchemaLoaded={setSpecContent}
        onError={onError}
      />
      {specContent === null ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <ApiReferenceReact
            configuration={{
              content: specContent,
              authentication: {
                preferredSecurityScheme: 'bearerAuth',
                securitySchemes: {
                  bearerAuth: { token: playgroundApiKey.token },
                },
              },
              baseServerURL: REACT_APP_SERVER_BASE_URL + '/' + schema,
              forceDarkModeState: colorScheme === 'dark' ? 'dark' : 'light',
              hideClientButton: true,
              hideDarkModeToggle: true,
              hideModels: schema === 'metadata',
              pathRouting: {
                basePath: getSettingsPath(SettingsPath.RestPlayground, {
                  schema,
                }),
              },
            }}
          />
        </Suspense>
      )}
    </StyledContainer>
  );
};
