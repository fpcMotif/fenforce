import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button, Dialog, Input } from 'effect/ui/kit';

import { AppRoute } from '../router/routes.ts';
import type { LinguiShape } from '../services/LinguiService.ts';
import type { CompanyRecord } from '../services/types.ts';
import { cls } from '../styles/className.ts';
import { controlStyles } from '../styles/controls.styles.ts';
import { layoutStyles } from '../styles/layout.styles.ts';
import { AppMessage, type AppMessageType, type AppModel } from './model.ts';

type HtmlHelper = Html.H<AppMessageType>;

export const filterCompanies = (
  companies: ReadonlyArray<CompanyRecord>,
  query: string,
  ownerFilter: string,
): ReadonlyArray<CompanyRecord> => {
  const normalizedQuery = query.trim().toLowerCase();
  return companies.filter((company) => {
    const matchesOwner =
      ownerFilter === '' || company.accountOwnerName === ownerFilter;
    const matchesQuery =
      normalizedQuery === '' ||
      company.name.toLowerCase().includes(normalizedQuery) ||
      company.domainName.primaryLinkLabel
        .toLowerCase()
        .includes(normalizedQuery);
    return matchesOwner && matchesQuery;
  });
};

const collectOwnerNames = (
  companies: ReadonlyArray<CompanyRecord>,
): ReadonlyArray<string> => {
  const owners = new Set<string>();
  for (const company of companies) {
    if (company.accountOwnerName) {
      owners.add(company.accountOwnerName);
    }
  }
  return Array.from(owners).sort();
};

const renderCompanyRow = (
  h: HtmlHelper,
  company: CompanyRecord,
  i18n: LinguiShape,
) => {
  const detailHref = AppRoute.CompanyDetail.href({
    params: { companyId: company.id },
  });
  const domainLabel = company.domainName.primaryLinkLabel;
  const domainUrl = company.domainName.primaryLinkUrl;

  return h.tr.key(company.id).children(
    h.td.class(cls(stylex.props(controlStyles.tableCell))).children(
      h.a
        .class(cls(stylex.props(controlStyles.recordLink)))
        .attr('href', detailHref)
        .on('click', AppMessage.NavigateTo({ path: detailHref }), {
          preventDefault: true,
        })
        .children(company.name),
    ),
    h.td.class(cls(stylex.props(controlStyles.tableCell))).children(
      domainUrl
        ? h.a
            .class(cls(stylex.props(controlStyles.domainLink)))
            .attr('href', domainUrl)
            .attr('target', '_blank')
            .attr('rel', 'noopener noreferrer')
            .children(domainLabel)
        : h.span
            .class(cls(stylex.props(controlStyles.mutedText)))
            .children('—'),
    ),
    h.td
      .class(cls(stylex.props(controlStyles.tableCell)))
      .children(
        company.accountOwnerName ??
          h.span
            .class(cls(stylex.props(controlStyles.mutedText)))
            .children('—'),
      ),
    h.td
      .class(cls(stylex.props(controlStyles.tableCell)))
      .children(company.createdByName),
    h.td
      .class(cls(stylex.props(controlStyles.tableCell)))
      .children(i18n.formatDate(company.createdAt)),
  );
};

const renderFilterBar = (h: HtmlHelper, model: AppModel, i18n: LinguiShape) => {
  const owners = collectOwnerNames(model.companies);
  const hasFilters = model.searchQuery !== '' || model.ownerFilter !== '';

  return h.div
    .class(cls(stylex.props(layoutStyles.filterBar)))
    .attr('role', 'search')
    .attr('aria-label', i18n.translate('companies.allLabel'))
    .children(
      Input(h, {
        props: { value: model.searchQuery },
        onUpdate: ({ value }) => AppMessage.SetSearchQuery({ value }),
      })
        .class(
          cls(stylex.props(controlStyles.input, controlStyles.searchInput)),
        )
        .attr('type', 'search')
        .attr('name', 'companySearch')
        .attr('aria-label', i18n.translate('companies.searchPlaceholder'))
        .attr('placeholder', i18n.translate('companies.searchPlaceholder')),
      h.select
        .class(cls(stylex.props(controlStyles.select)))
        .attr('name', 'ownerFilter')
        .attr('aria-label', i18n.translate('companies.colOwner'))
        .prop('value', model.ownerFilter)
        .on('change', ({ value }) => AppMessage.SetOwnerFilter({ value }))
        .children(
          h.option
            .attr('value', '')
            .children(i18n.translate('companies.ownerFilterAll')),
          ...owners.map((owner) =>
            h.option.key(owner).attr('value', owner).children(owner),
          ),
        ),
      hasFilters
        ? Button(h, { onPress: AppMessage.ClearFilters() })
            .class(cls(stylex.props(controlStyles.secondaryButton)))
            .children(i18n.translate('companies.clearFilters'))
        : null,
    );
};

const renderCreateCompanyDialog = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) =>
  Dialog(h, {
    key: 'create-company-dialog',
    props: {
      open: model.isCreateDialogOpen,
      modal: true,
      topLayer: false,
    },
    onEmit: {
      RequestedOpen: () => AppMessage.OpenCreateDialog(),
      RequestedClose: () => AppMessage.CloseCreateDialog(),
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div.children(
        dialog
          .trigger(
            h.button.class(cls(stylex.props(controlStyles.primaryButton))),
          )
          .children(i18n.translate('companies.newButton')),
        dialog.portal(
          h.div.children(
            dialog.backdrop(
              h.div.class(cls(stylex.props(layoutStyles.dialogBackdrop))),
            ),
            dialog.viewport(
              h.div
                .class(cls(stylex.props(layoutStyles.dialogViewport)))
                .children(
                  dialog.popup(
                    h.div
                      .class(cls(stylex.props(layoutStyles.dialogPopup)))
                      .children(
                        dialog
                          .title(
                            h.h2.class(
                              cls(stylex.props(layoutStyles.pageTitle)),
                            ),
                          )
                          .children(i18n.translate('companies.dialogTitle')),
                        dialog
                          .description(
                            h.p.class(
                              cls(stylex.props(layoutStyles.pageSubtitle)),
                            ),
                          )
                          .children(
                            i18n.translate('companies.dialogDescription'),
                          ),
                        h.form
                          .class(cls(stylex.props(layoutStyles.formStack)))
                          .on('submit', AppMessage.CreateCompany(), {
                            preventDefault: true,
                          })
                          .children(
                            h.label
                              .class(cls(stylex.props(layoutStyles.fieldLabel)))
                              .children(
                                h.span(i18n.translate('companies.fieldName')),
                                Input(h, {
                                  props: { value: model.draftCompanyName },
                                  onUpdate: ({ value }) =>
                                    AppMessage.SetDraftCompanyName({ value }),
                                })
                                  .class(cls(stylex.props(controlStyles.input)))
                                  .attr('name', 'companyName')
                                  .attr('required', ''),
                              ),
                            h.label
                              .class(cls(stylex.props(layoutStyles.fieldLabel)))
                              .children(
                                h.span(i18n.translate('companies.fieldDomain')),
                                Input(h, {
                                  props: { value: model.draftCompanyDomain },
                                  onUpdate: ({ value }) =>
                                    AppMessage.SetDraftCompanyDomain({ value }),
                                })
                                  .class(cls(stylex.props(controlStyles.input)))
                                  .attr('name', 'companyDomain')
                                  .attr('placeholder', 'acme.example'),
                              ),
                            h.label
                              .class(cls(stylex.props(layoutStyles.fieldLabel)))
                              .children(
                                h.span(i18n.translate('companies.fieldOwner')),
                                Input(h, {
                                  props: { value: model.draftCompanyOwner },
                                  onUpdate: ({ value }) =>
                                    AppMessage.SetDraftCompanyOwner({ value }),
                                })
                                  .class(cls(stylex.props(controlStyles.input)))
                                  .attr('name', 'companyOwner'),
                              ),
                            h.div
                              .class(cls(stylex.props(layoutStyles.rowActions)))
                              .children(
                                dialog
                                  .close(
                                    h.button.class(
                                      cls(
                                        stylex.props(
                                          controlStyles.secondaryButton,
                                        ),
                                      ),
                                    ),
                                  )
                                  .children(i18n.translate('companies.cancel')),
                                Button(h, { props: { type: 'submit' } })
                                  .class(
                                    cls(
                                      stylex.props(controlStyles.primaryButton),
                                    ),
                                  )
                                  .children(
                                    i18n.translate('companies.createSubmit'),
                                  ),
                              ),
                          ),
                      ),
                  ),
                ),
            ),
          ),
        ),
      ),
  });

const renderCompaniesTable = (
  h: HtmlHelper,
  filtered: ReadonlyArray<CompanyRecord>,
  i18n: LinguiShape,
) =>
  h.section
    .class(cls(stylex.props(controlStyles.tableCard)))
    .attr('aria-label', i18n.translate('companies.title'))
    .children(
      h.div
        .class(cls(stylex.props(controlStyles.tableToolbar)))
        .children(
          h.span(i18n.translate('companies.allLabel')),
          h.span
            .class(cls(stylex.props(controlStyles.mutedText)))
            .children(`${i18n.formatNumber(filtered.length)}`),
        ),
      h.div.class(cls(stylex.props(controlStyles.tableScroll))).children(
        h.table
          .class(cls(stylex.props(controlStyles.table)))
          .attr('role', 'grid')
          .children(
            h.thead(
              h.tr(
                h.th
                  .class(cls(stylex.props(controlStyles.tableHeaderCell)))
                  .attr('scope', 'col')
                  .children(i18n.translate('companies.colName')),
                h.th
                  .class(cls(stylex.props(controlStyles.tableHeaderCell)))
                  .attr('scope', 'col')
                  .children(i18n.translate('companies.colDomain')),
                h.th
                  .class(cls(stylex.props(controlStyles.tableHeaderCell)))
                  .attr('scope', 'col')
                  .children(i18n.translate('companies.colOwner')),
                h.th
                  .class(cls(stylex.props(controlStyles.tableHeaderCell)))
                  .attr('scope', 'col')
                  .children(i18n.translate('companies.colCreatedBy')),
                h.th
                  .class(cls(stylex.props(controlStyles.tableHeaderCell)))
                  .attr('scope', 'col')
                  .children(i18n.translate('companies.colCreatedAt')),
              ),
            ),
            h.tbody(
              ...filtered.map((company) => renderCompanyRow(h, company, i18n)),
            ),
          ),
      ),
      filtered.length === 0
        ? h.div
            .class(cls(stylex.props(controlStyles.emptyState)))
            .children(
              h.strong(i18n.translate('companies.emptyTitle')),
              h.span(i18n.translate('companies.emptyBody')),
            )
        : null,
    );

export const renderCompaniesPage = (
  h: HtmlHelper,
  model: AppModel,
  workspaceName: string,
  i18n: LinguiShape,
) => {
  const filtered = filterCompanies(
    model.companies,
    model.searchQuery,
    model.ownerFilter,
  );

  return h.div
    .class(cls(stylex.props(layoutStyles.page)))
    .children(
      h.div
        .class(cls(stylex.props(layoutStyles.breadcrumb)))
        .children(`${workspaceName} / ${i18n.translate('companies.title')}`),
      h.header
        .class(cls(stylex.props(layoutStyles.pageHeader)))
        .children(
          h.div.children(
            h.h1
              .class(cls(stylex.props(layoutStyles.pageTitle)))
              .children(i18n.translate('companies.title')),
            h.p
              .class(cls(stylex.props(layoutStyles.pageSubtitle)))
              .children(i18n.translate('companies.subtitle')),
          ),
          renderCreateCompanyDialog(h, model, i18n),
        ),
      renderFilterBar(h, model, i18n),
      renderCompaniesTable(h, filtered, i18n),
    );
};

export const renderUnmigratedRouteView = (
  h: HtmlHelper,
  currentPath: string,
  i18n: LinguiShape,
) =>
  h.div.class(cls(stylex.props(layoutStyles.page))).children(
    h.section.class(cls(stylex.props(layoutStyles.gateCard))).children(
      h.h1
        .class(cls(stylex.props(layoutStyles.pageTitle)))
        .children(i18n.translate('route.unmigratedTitle')),
      h.p
        .class(cls(stylex.props(layoutStyles.pageSubtitle)))
        .children(`${currentPath} — ${i18n.translate('route.unmigratedBody')}`),
      Button(h, {
        onPress: AppMessage.NavigateTo({ path: '/objects/companies' }),
      })
        .class(cls(stylex.props(controlStyles.primaryButton)))
        .children(i18n.translate('route.backToCompanies')),
    ),
  );
