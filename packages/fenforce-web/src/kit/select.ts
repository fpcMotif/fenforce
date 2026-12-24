import type { Html } from '@effect/ui/html';
import { Select } from '@effect/ui-kit';
import { isString } from '@sniptt/guards';
import * as stylex from '@stylexjs/stylex';
import { Function as Fn } from 'effect';
import { tokens } from '../theme/tokens.stylex.ts';
import { checkIcon, chevronDownIcon } from './icons.ts';
import { sx } from './sx.ts';

export type SelectOptionItem = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
};

export type KitSelectOptions<Msg> = {
  readonly key: string;
  readonly id?: string | undefined;
  readonly label: string;
  readonly open: boolean;
  readonly value?: string | null | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly items: readonly SelectOptionItem[];
  readonly onOpenChange: (open: boolean) => NoInfer<Msg>;
  readonly onValueChange: (value: string) => NoInfer<Msg>;
};

const styles = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceXs,
    width: '100%',
  },
  label: {
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    fontWeight: 500,
    color: tokens.text,
    textAlign: 'start',
  },
  trigger: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spaceSm,
    width: '100%',
    minHeight: tokens.controlHeight,
    paddingBlock: tokens.spaceRowY,
    paddingInlineStart: tokens.spaceRowX,
    paddingInlineEnd: tokens.spaceRowX,
    backgroundColor: tokens.surface,
    color: tokens.text,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusSm,
    cursor: 'pointer',
    textAlign: 'start',
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '1px' },
  },
  value: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  icon: {
    display: 'inline-flex',
    alignItems: 'center',
    color: tokens.textMuted,
    flexShrink: 0,
  },
  positioner: {
    position: 'relative',
    zIndex: 40,
    marginTop: tokens.spaceXs,
  },
  hidden: {
    display: 'none',
  },
  popup: {
    backgroundColor: tokens.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusMd,
    boxShadow: tokens.shadowDialog,
    padding: tokens.spaceXs,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spaceSm,
    paddingBlock: tokens.spaceRowY,
    paddingInlineStart: tokens.spaceRowX,
    paddingInlineEnd: tokens.spaceRowX,
    borderRadius: tokens.radiusSm,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    color: tokens.text,
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': tokens.surfaceHover,
      ':is([data-highlighted])': tokens.surfaceHover,
      ':is([data-selected])': tokens.surfaceSubtle,
    },
  },
  indicator: {
    display: 'inline-flex',
    alignItems: 'center',
    color: tokens.accentText,
  },
});

export const KitSelect = <Msg>(
  h: Html.H<Msg>,
  options: KitSelectOptions<Msg>,
) =>
  Select(h, {
    key: options.key,
    props: {
      id: options.id,
      open: options.open,
      items: options.items,
      value: options.value,
      placeholder: options.placeholder,
      disabled: options.disabled,
      topLayer: false,
      modal: false,
      alignItemWithTrigger: false,
      sideOffset: 4,
    },
    onEmit: {
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Picked: ({ value }) =>
        isString(value) ? options.onValueChange(value) : undefined,
      Settled: Fn.constUndefined,
    },
    view: (select) =>
      h.div.class(sx(styles.root)).children(
        select.label(h.div).class(sx(styles.label)).children(options.label),
        select
          .trigger(h.button)
          .class(sx(styles.trigger))
          .children(
            select.value(h.span).class(sx(styles.value)),
            select
              .icon(h.span)
              .class(sx(styles.icon))
              .children(chevronDownIcon(h)),
          ),
        select
          .positioner(h.div)
          .class(sx(styles.positioner, !select.mounted && styles.hidden))
          .children(
            select
              .popup(h.div)
              .class(sx(styles.popup))
              .children(
                select
                  .list(h.div)
                  .class(sx(styles.list))
                  .children(
                    ...options.items.map((item) => {
                      const indicator = select.itemIndicator({
                        element: h.span,
                        value: item.value,
                      });

                      return select
                        .item({ element: h.div, value: item.value })
                        .class(sx(styles.item))
                        .children(
                          select.itemText(h.div).children(item.label),
                          indicator === undefined
                            ? undefined
                            : indicator
                                .class(sx(styles.indicator))
                                .children(checkIcon(h)),
                        );
                    }),
                  ),
              ),
          ),
      ),
  });
