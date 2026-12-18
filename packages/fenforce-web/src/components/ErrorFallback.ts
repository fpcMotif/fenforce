import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { cls } from '../styles/className.ts';
import { controlStyles } from '../styles/controls.styles.ts';
import { layoutStyles } from '../styles/layout.styles.ts';

export const renderRootErrorFallback = (h: Html.H<never>) =>
  h.div.class(cls(stylex.props(layoutStyles.gateContainer))).children(
    h.section
      .class(cls(stylex.props(layoutStyles.gateCard)))
      .attr('role', 'alert')
      .children(
        h.h1
          .class(cls(stylex.props(layoutStyles.pageTitle)))
          .children('Unable to load Fenforce'),
        h.p
          .class(cls(stylex.props(layoutStyles.pageSubtitle)))
          .children('Check your connection and reload to recover.'),
        h.div.class(cls(stylex.props(layoutStyles.rowActions))).children(
          h.a
            .class(cls(stylex.props(controlStyles.primaryButton)))
            .attr('href', '/objects/companies')
            .children('Reload'),
        ),
      ),
  );
