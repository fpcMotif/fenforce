import { useAuthActions } from '@convex-dev/auth/react';
import { useLingui } from '@lingui/react/macro';
import * as stylex from '@stylexjs/stylex';
import { useQueryClient } from '@tanstack/react-query';
import { ConvexError } from 'convex/values';
import { useEffect } from 'react';

import { convexPreviewStyles } from './convexPreviewStyles';

type PreviewErrorProps = { error?: unknown };

export const PreviewError = ({ error }: PreviewErrorProps) => {
  const { t } = useLingui();
  const { signOut } = useAuthActions();
  const queryClient = useQueryClient();
  const sessionEnded =
    error instanceof ConvexError && error.data === 'UNAUTHENTICATED';

  useEffect(() => queryClient.clear(), [queryClient]);

  return (
    <div className={stylex.props(convexPreviewStyles.gate).className}>
      <div
        className={stylex.props(convexPreviewStyles.gateCard).className}
        role="alert"
      >
        <h1 className={stylex.props(convexPreviewStyles.gateTitle).className}>
          {sessionEnded
            ? t`Your session has ended`
            : t`Unable to load Fenforce`}
        </h1>
        <p className={stylex.props(convexPreviewStyles.gateCopy).className}>
          {sessionEnded
            ? t`Sign in again to continue.`
            : t`Check your connection and try again.`}
        </p>
        <div
          className={stylex.props(convexPreviewStyles.formActions).className}
        >
          {!sessionEnded && (
            <button
              className={
                stylex.props(convexPreviewStyles.secondaryButton).className
              }
              type="button"
              onClick={() => window.location.reload()}
            >
              {t`Reload`}
            </button>
          )}
          <button
            className={
              stylex.props(convexPreviewStyles.secondaryButton).className
            }
            type="button"
            onClick={() => void signOut()}
          >
            {sessionEnded ? t`Sign in again` : t`Sign out`}
          </button>
        </div>
      </div>
    </div>
  );
};
