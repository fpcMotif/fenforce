import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import type { AccountPreviewRow } from '../../domain/account-preview.ts';
import { ACCOUNT_PROOF_ROWS } from '../../domain/account-preview.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatCurrencyAmount,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../../domain/locale.ts';
import { DensityModeSchema, ResolvedThemeSchema } from '../../domain/theme.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitDialog } from '../../kit/dialog.ts';
import { KitField } from '../../kit/field.ts';
import { KitInput } from '../../kit/input.ts';
import { sx } from '../../kit/sx.ts';
import { DARK_PALETTE, LIGHT_PALETTE } from '../../theme/palette.ts';
import { tokens } from '../../theme/tokens.stylex.ts';

const CompaniesMessage = UiSchema.TaggedEnum({
  UpdatedFilter: { query: Schema.String },
  ToggledDialog: { open: Schema.Boolean },
});

const CompaniesModelSchema = Schema.Struct({
  query: Schema.String,
  dialogOpen: Schema.Boolean,
});

const styles = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceLg,
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: tokens.spaceMd,
  },
  headingGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceXs,
  },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeXl,
    fontWeight: 600,
    color: tokens.text,
    textAlign: 'start',
  },
  subtitle: {
    margin: 0,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
    textAlign: 'start',
  },
  toolbar: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: tokens.spaceMd,
    flexWrap: 'wrap',
  },
  searchBox: {
    minWidth: '240px',
    flexGrow: 1,
    maxWidth: '380px',
  },
  tableWrap: {
    width: '100%',
    backgroundColor: tokens.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderSubtle,
    borderRadius: tokens.radiusMd,
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
  },
  headCell: {
    paddingBlock: tokens.tableCellY,
    paddingInlineStart: tokens.spaceRowX,
    paddingInlineEnd: tokens.spaceRowX,
    textAlign: 'start',
    fontSize: tokens.fontSizeXs,
    fontWeight: 600,
    color: tokens.textMuted,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.borderSubtle,
    backgroundColor: tokens.surfaceSubtle,
  },
  bodyRow: {
    backgroundColor: {
      default: tokens.surface,
      ':hover': tokens.surfaceHover,
    },
  },
  bodyCell: {
    paddingBlock: tokens.tableCellY,
    paddingInlineStart: tokens.spaceRowX,
    paddingInlineEnd: tokens.spaceRowX,
    textAlign: 'start',
    color: tokens.text,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.borderSubtle,
  },
  numericCell: {
    fontFamily: tokens.fontMono,
    fontVariantNumeric: 'tabular-nums',
  },
  emptyState: {
    padding: tokens.spaceLg,
    textAlign: 'center',
    color: tokens.textMuted,
    fontSize: tokens.fontSizeSm,
  },
  tokenList: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: tokens.spaceSm,
    fontFamily: tokens.fontMono,
    fontSize: tokens.fontSizeXs,
    color: tokens.text,
  },
});

const filterRows = (query: string): readonly AccountPreviewRow[] => {
  const clean = query.trim().toLowerCase();

  if (clean.length === 0) {
    return ACCOUNT_PROOF_ROWS;
  }

  return ACCOUNT_PROOF_ROWS.filter(
    (row) =>
      row.name.toLowerCase().includes(clean) ||
      row.domain.toLowerCase().includes(clean) ||
      row.ownerName.toLowerCase().includes(clean),
  );
};

const renderRow = (
  h: Html.H<typeof CompaniesMessage.Type>,
  row: AccountPreviewRow,
) =>
  h.tr
    .key(row.id)
    .class(sx(styles.bodyRow))
    .children(
      h.td.class(sx(styles.bodyCell)).children(row.name),
      h.td.class(sx(styles.bodyCell)).children(row.domain),
      h.td.class(sx(styles.bodyCell)).children(row.ownerName),
      h.td
        .class(sx(styles.bodyCell, styles.numericCell))
        .children(
          formatCurrencyAmount(row.pipelineAmount, DEFAULT_FORMAT_PREFERENCES),
        ),
      h.td
        .class(sx(styles.bodyCell, styles.numericCell))
        .children(
          formatIsoDate(new Date(row.updatedAtIso), DEFAULT_FORMAT_PREFERENCES),
        ),
    );

export const CompaniesProofPage = Html.component({
  name: 'CompaniesProofPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    initialQuery: Schema.String,
    resolvedTheme: ResolvedThemeSchema,
    density: DensityModeSchema,
  }),
  model: CompaniesModelSchema,
  message: CompaniesMessage,
}).make({
  init: ($) => ({
    query: $.props.initialQuery,
    dialogOpen: false,
  }),
  update: {
    UpdatedFilter: ($, { query }) => $.evolve({ query }),
    ToggledDialog: ($, { open }) => $.evolve({ dialogOpen: open }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const rows = filterRows(model.query);

    const activePalette =
      h.props.resolvedTheme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

    return h.section.class(sx(styles.page)).children(
      h.div.class(sx(styles.header)).children(
        h.div
          .class(sx(styles.headingGroup))
          .children(
            h.h1.class(sx(styles.title)).children(t('Account preview')),
            h.p
              .class(sx(styles.subtitle))
              .children(
                t(
                  'Representative StyleX and @effect/ui-kit surface with light and dark parity.',
                ),
              ),
          ),
        KitDialog(h, {
          key: 'tokens-proof-dialog',
          open: model.dialogOpen,
          triggerLabel: t('Inspect tokens'),
          title: t('StyleX proof tokens'),
          description: `${h.props.resolvedTheme} · ${h.props.density}`,
          closeLabel: t('Close'),
          onOpenChange: (open) => CompaniesMessage.ToggledDialog({ open }),
          body: () =>
            h.div
              .class(sx(styles.tokenList))
              .children(
                h.span(`bg: ${activePalette.bg}`),
                h.span(`surface: ${activePalette.surface}`),
                h.span(`text: ${activePalette.text}`),
                h.span(`accent: ${activePalette.accent}`),
              ),
        }),
      ),
      h.div.class(sx(styles.toolbar)).children(
        h.div.class(sx(styles.searchBox)).children(
          KitField(h, {
            key: 'search-companies',
            label: t('Search companies'),
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.query },
                placeholder: t('Search companies'),
                onUpdate: ({ value }) =>
                  CompaniesMessage.UpdatedFilter({ query: value }),
              }),
          }),
        ),
      ),
      h.div
        .class(sx(styles.tableWrap))
        .children(
          rows.length === 0
            ? h.p
                .class(sx(styles.emptyState))
                .children(t('No companies match your filter.'))
            : h.table
                .class(sx(styles.table))
                .children(
                  h.thead.children(
                    h.tr.children(
                      h.th.class(sx(styles.headCell)).children(t('Companies')),
                      h.th.class(sx(styles.headCell)).children(t('Domain')),
                      h.th.class(sx(styles.headCell)).children(t('Owner')),
                      h.th
                        .class(sx(styles.headCell))
                        .children(t('Pipeline value')),
                      h.th
                        .class(sx(styles.headCell))
                        .children(t('Last updated')),
                    ),
                  ),
                  h.tbody.children(...rows.map((row) => renderRow(h, row))),
                ),
        ),
    );
  },
});
