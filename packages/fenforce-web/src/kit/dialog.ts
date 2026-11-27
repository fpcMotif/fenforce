import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Dialog } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { Function as Fn } from 'effect';
import { tokens } from '../theme/tokens.stylex.ts';
import { closeIcon } from './icons.ts';
import { sx } from './sx.ts';

export type KitDialogOptions<Msg, R = never> = {
  readonly key: string;
  readonly open: boolean;
  readonly triggerLabel: string;
  readonly triggerVariant?: 'primary' | 'secondary' | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly closeLabel: string;
  readonly onOpenChange: (open: boolean) => NoInfer<Msg>;
  readonly body: () => View.Input<Msg, R>;
};

const styles = stylex.create({
  trigger: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spaceSm,
    minHeight: tokens.controlHeight,
    paddingBlock: tokens.spaceRowY,
    paddingInline: tokens.spaceMd,
    backgroundColor: {
      default: tokens.surface,
      ':hover': tokens.surfaceHover,
    },
    color: tokens.text,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    fontWeight: 500,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusSm,
    cursor: 'pointer',
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '2px' },
  },
  triggerPrimary: {
    backgroundColor: {
      default: tokens.accent,
      ':hover': tokens.accentHover,
    },
    borderColor: tokens.accent,
    color: tokens.accentContrast,
  },
  backdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(9, 13, 22, 0.56)',
    zIndex: 50,
  },
  viewport: {
    position: 'fixed',
    inset: 0,
    display: 'grid',
    placeItems: 'center',
    padding: tokens.spaceMd,
    zIndex: 51,
  },
  popup: {
    width: '100%',
    maxWidth: '520px',
    backgroundColor: tokens.surface,
    color: tokens.text,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusLg,
    padding: tokens.spaceLg,
    boxShadow: tokens.shadowDialog,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceMd,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: tokens.spaceMd,
  },
  title: {
    margin: 0,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeLg,
    fontWeight: 600,
    color: tokens.text,
  },
  description: {
    margin: 0,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
  },
  closeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spaceXs,
    minHeight: '30px',
    paddingBlock: tokens.spaceXs,
    paddingInline: tokens.spaceSm,
    backgroundColor: {
      default: tokens.surfaceSubtle,
      ':hover': tokens.surfaceHover,
    },
    color: tokens.text,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusSm,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeXs,
    cursor: 'pointer',
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '2px' },
  },
});

export const KitDialog = <Msg, R = never>(
  h: Html.H<Msg>,
  options: KitDialogOptions<Msg, R>,
) =>
  Dialog(h, {
    key: options.key,
    props: { open: options.open, modal: true, topLayer: false },
    onEmit: {
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Settled: Fn.constUndefined,
    },
    view: (dialog) => {
      const portal = dialog.portal(h.dialog);
      const backdrop = dialog.backdrop(h.div);

      return h.div.children(
        dialog
          .trigger(h.button)
          .class(
            sx(
              styles.trigger,
              options.triggerVariant === 'primary' && styles.triggerPrimary,
            ),
          )
          .children(options.triggerLabel),
        portal === undefined
          ? undefined
          : portal
              .on('keydown', ({ key }) =>
                key === 'Escape' ? options.onOpenChange(false) : undefined,
              )
              .children(
                backdrop === undefined
                  ? undefined
                  : backdrop.class(sx(styles.backdrop)),
                dialog
                  .viewport(h.div)
                  .class(sx(styles.viewport))
                  .children(
                    dialog
                      .popup(h.div)
                      .class(sx(styles.popup))
                      .children(
                        h.div
                          .class(sx(styles.header))
                          .children(
                            dialog
                              .title(h.h2)
                              .class(sx(styles.title))
                              .children(options.title),
                            dialog
                              .close(h.button)
                              .class(sx(styles.closeButton))
                              .children(closeIcon(h), options.closeLabel),
                          ),
                        options.description === undefined
                          ? undefined
                          : dialog
                              .description(h.p)
                              .class(sx(styles.description))
                              .children(options.description),
                        options.body(),
                      ),
                  ),
              ),
      );
    },
  });
