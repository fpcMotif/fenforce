import { useAuthActions } from '@convex-dev/auth/react';
import { convexQuery, useConvexPaginatedQuery } from '@convex-dev/react-query';
import { useLingui } from '@lingui/react/macro';
import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useConvexConnectionState, useMutation } from 'convex/react';
import {
  createContext,
  useContext,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { MainButton } from 'twenty-ui/components';
import {
  IconBuildingSkyscraper,
  IconChevronLeft,
  IconPlus,
} from 'twenty-ui/icon';

import { api } from '../../../../../deployments/convex/convex/_generated/api';
import type { Id } from '../../../../../deployments/convex/convex/_generated/dataModel';
import { CompanyForm, type CompanyFormValues } from './CompanyForm';
import { convexPreviewStyles } from './convexPreviewStyles';

type WorkspaceContextValue = {
  workspaceId: Id<'workspaces'>;
  workspaceName: string;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const useWorkspace = () => {
  const workspace = useContext(WorkspaceContext);

  if (workspace === null) {
    throw new Error('Workspace context is unavailable');
  }

  return workspace;
};

const WorkspaceCreation = ({
  onCreated,
}: {
  onCreated: (workspaceId: Id<'workspaces'>, name: string) => void;
}) => {
  const { t } = useLingui();
  const createWorkspace = useMutation(api.workspaces.create);
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasError, setHasError] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setHasError(false);

    try {
      const workspaceId = await createWorkspace({ name: name.trim() });
      onCreated(workspaceId, name.trim());
    } catch {
      setHasError(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={stylex.props(convexPreviewStyles.gate).className}>
      <section className={stylex.props(convexPreviewStyles.gateCard).className}>
        <div className={stylex.props(convexPreviewStyles.gateMark).className}>
          <IconBuildingSkyscraper size={22} />
        </div>
        <h1 className={stylex.props(convexPreviewStyles.gateTitle).className}>
          {t`Create your workspace`}
        </h1>
        <p className={stylex.props(convexPreviewStyles.gateCopy).className}>
          {t`Your companies belong to a workspace.`}
        </p>
        <form
          className={stylex.props(convexPreviewStyles.form).className}
          onSubmit={submit}
        >
          <label
            className={stylex.props(convexPreviewStyles.formLabel).className}
          >
            <span>{t`Workspace name`}</span>
            <input
              className={stylex.props(convexPreviewStyles.formField).className}
              name="workspaceName"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              required
              autoFocus
            />
          </label>
          {hasError && (
            <p
              className={stylex.props(convexPreviewStyles.formError).className}
              role="alert"
            >
              {t`Unable to create a workspace. Try again.`}
            </p>
          )}
          <MainButton type="submit" fullWidth loading={isSubmitting}>
            {t`Create workspace`}
          </MainButton>
        </form>
      </section>
    </div>
  );
};

export const WorkspaceGate = ({ children }: { children: ReactNode }) => {
  const { t } = useLingui();
  const { signOut } = useAuthActions();
  const connection = useConvexConnectionState();
  const workspaces = useConvexPaginatedQuery(
    api.workspaces.listMine,
    {},
    { initialNumItems: 50 },
  );
  const [preferredWorkspace, setPreferredWorkspace] = useState<{
    workspaceId: Id<'workspaces'>;
    name: string;
  } | null>(null);

  if (workspaces.status === 'LoadingFirstPage') {
    return (
      <div
        className={stylex.props(convexPreviewStyles.gate).className}
        role="status"
      >
        <div className={stylex.props(convexPreviewStyles.gateCard).className}>
          {t`Loading your workspaces…`}
        </div>
      </div>
    );
  }

  if (workspaces.results.length === 0 && preferredWorkspace === null) {
    return (
      <WorkspaceCreation
        onCreated={(workspaceId, name) =>
          setPreferredWorkspace({ workspaceId, name })
        }
      />
    );
  }

  const selected =
    workspaces.results.find(
      (workspace) => workspace.workspaceId === preferredWorkspace?.workspaceId,
    ) ?? workspaces.results[0];
  const workspaceId = preferredWorkspace?.workspaceId ?? selected?.workspaceId;
  const workspaceName =
    selected?.workspaceId === workspaceId
      ? selected.name
      : (preferredWorkspace?.name ?? '');

  if (workspaceId === undefined) {
    return null;
  }

  return (
    <WorkspaceContext.Provider value={{ workspaceId, workspaceName }}>
      <div className={stylex.props(convexPreviewStyles.app).className}>
        <aside className={stylex.props(convexPreviewStyles.sidebar).className}>
          <div className={stylex.props(convexPreviewStyles.brand).className}>
            Fenforce
          </div>
          <label
            className={
              stylex.props(convexPreviewStyles.workspacePicker).className
            }
          >
            <span
              className={stylex.props(convexPreviewStyles.srOnly).className}
            >
              {t`Workspace`}
            </span>
            <select
              className={
                stylex.props(convexPreviewStyles.workspacePickerSelect)
                  .className
              }
              value={workspaceId}
              onChange={(event) => {
                const nextWorkspace = workspaces.results.find(
                  (workspace) => workspace.workspaceId === event.target.value,
                );

                if (nextWorkspace) {
                  setPreferredWorkspace({
                    workspaceId: nextWorkspace.workspaceId,
                    name: nextWorkspace.name,
                  });
                }
              }}
            >
              {workspaces.results.map((workspace) => (
                <option
                  key={workspace.workspaceId}
                  value={workspace.workspaceId}
                >
                  {workspace.name}
                </option>
              ))}
              {selected === undefined && (
                <option value={workspaceId}>{workspaceName}</option>
              )}
            </select>
          </label>
          {workspaces.status === 'CanLoadMore' && (
            <button
              className={
                stylex.props(
                  convexPreviewStyles.textButton,
                  convexPreviewStyles.sidebarMore,
                ).className
              }
              type="button"
              onClick={() => workspaces.loadMore(50)}
            >
              {t`Load more workspaces`}
            </button>
          )}
          <div
            className={
              stylex.props(convexPreviewStyles.sidebarSection).className
            }
          >{t`Objects`}</div>
          <nav aria-label={t`Workspace navigation`}>
            <Link
              to="/objects/companies"
              className={
                stylex.props(convexPreviewStyles.sidebarLink).className
              }
              activeProps={{
                className: stylex.props(
                  convexPreviewStyles.sidebarLink,
                  convexPreviewStyles.sidebarLinkActive,
                ).className,
              }}
            >
              <IconBuildingSkyscraper size={16} />
              <span
                className={
                  stylex.props(convexPreviewStyles.sidebarLinkLabel).className
                }
              >{t`Companies`}</span>
            </Link>
          </nav>
          <button
            className={stylex.props(convexPreviewStyles.signout).className}
            type="button"
            onClick={() => void signOut()}
          >
            {t`Sign out`}
          </button>
        </aside>
        <div className={stylex.props(convexPreviewStyles.content).className}>
          {!connection.isWebSocketConnected && connection.hasEverConnected && (
            <div
              className={stylex.props(convexPreviewStyles.connection).className}
              role="status"
            >
              {t`Connection interrupted. Your changes will resume when you reconnect.`}
            </div>
          )}
          <main>{children}</main>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
};

const formatDate = (timestamp: number) =>
  new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));

export const CompaniesPage = () => {
  const { t } = useLingui();
  const { workspaceId, workspaceName } = useWorkspace();
  const navigate = useNavigate();
  const createCompany = useMutation(api.workspaceCompanies.create);
  const companies = useConvexPaginatedQuery(
    api.workspaceCompanies.list,
    { workspaceId },
    { initialNumItems: 25 },
  );
  const [isCreating, setIsCreating] = useState(false);

  const saveCompany = async (values: CompanyFormValues) => {
    const companyId = await createCompany({ workspaceId, ...values });
    setIsCreating(false);
    await navigate({ to: '/object/company/$companyId', params: { companyId } });
  };

  return (
    <div className={stylex.props(convexPreviewStyles.page).className}>
      <div className={stylex.props(convexPreviewStyles.breadcrumb).className}>
        {workspaceName} / {t`Companies`}
      </div>
      <header
        className={stylex.props(convexPreviewStyles.pageHeader).className}
      >
        <div>
          <h1
            className={
              stylex.props(convexPreviewStyles.pageHeaderTitle).className
            }
          >{t`Companies`}</h1>
          <p
            className={
              stylex.props(convexPreviewStyles.pageHeaderDescription).className
            }
          >{t`Manage the companies in your workspace.`}</p>
        </div>
        <MainButton
          type="button"
          startIcon={<IconPlus size={16} />}
          onClick={() => setIsCreating(true)}
        >
          {t`New company`}
        </MainButton>
      </header>
      {isCreating && (
        <section
          className={
            stylex.props(
              convexPreviewStyles.surfaceCard,
              convexPreviewStyles.editor,
            ).className
          }
          aria-label={t`New company`}
        >
          <h2
            className={stylex.props(convexPreviewStyles.sectionTitle).className}
          >{t`New company`}</h2>
          <CompanyForm
            workspaceId={workspaceId}
            onSave={saveCompany}
            onCancel={() => setIsCreating(false)}
          />
        </section>
      )}
      <section
        className={stylex.props(convexPreviewStyles.surfaceCard).className}
        aria-label={t`Companies`}
      >
        <div
          className={stylex.props(convexPreviewStyles.recordsToolbar).className}
        >
          <span>{t`All companies`}</span>
          <span className={stylex.props(convexPreviewStyles.muted).className}>
            {companies.status === 'LoadingFirstPage'
              ? t`Loading…`
              : t`${companies.results.length} loaded`}
          </span>
        </div>
        <div
          className={stylex.props(convexPreviewStyles.tableScroll).className}
        >
          <table
            className={stylex.props(convexPreviewStyles.recordsTable).className}
          >
            <thead>
              <tr>
                <th
                  className={
                    stylex.props(convexPreviewStyles.tableHeaderCell).className
                  }
                  scope="col"
                >{t`Name`}</th>
                <th
                  className={
                    stylex.props(convexPreviewStyles.tableHeaderCell).className
                  }
                  scope="col"
                >{t`Domain Name`}</th>
                <th
                  className={
                    stylex.props(convexPreviewStyles.tableHeaderCell).className
                  }
                  scope="col"
                >{t`Account Owner`}</th>
                <th
                  className={
                    stylex.props(convexPreviewStyles.tableHeaderCell).className
                  }
                  scope="col"
                >{t`Created by`}</th>
                <th
                  className={
                    stylex.props(convexPreviewStyles.tableHeaderCell).className
                  }
                  scope="col"
                >{t`Creation date`}</th>
              </tr>
            </thead>
            <tbody>
              {companies.results.map((company, index) => {
                const cellClassName = stylex.props(
                  convexPreviewStyles.tableCell,
                  index === companies.results.length - 1 &&
                    convexPreviewStyles.tableCellLastRow,
                ).className;

                return (
                  <tr
                    key={company._id}
                    className={
                      stylex.props(convexPreviewStyles.tableBodyRow).className
                    }
                  >
                    <td className={cellClassName}>
                      <Link
                        to="/object/company/$companyId"
                        params={{ companyId: company._id }}
                        className={
                          stylex.props(convexPreviewStyles.recordName).className
                        }
                      >
                        <span
                          className={
                            stylex.props(convexPreviewStyles.companyIcon)
                              .className
                          }
                        >
                          <IconBuildingSkyscraper size={15} />
                        </span>
                        {company.name}
                      </Link>
                    </td>
                    <td className={cellClassName}>
                      {company.domainName.primaryLinkUrl ? (
                        <a
                          className={
                            stylex.props(convexPreviewStyles.domainLink)
                              .className
                          }
                          href={company.domainName.primaryLinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {company.domainName.primaryLinkLabel}
                        </a>
                      ) : (
                        <span
                          className={
                            stylex.props(convexPreviewStyles.muted).className
                          }
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td className={cellClassName}>
                      {company.accountOwnerName ?? (
                        <span
                          className={
                            stylex.props(convexPreviewStyles.muted).className
                          }
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td className={cellClassName}>{company.createdByName}</td>
                    <td className={cellClassName}>
                      {formatDate(company.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {companies.status === 'LoadingFirstPage' && (
          <div
            className={stylex.props(convexPreviewStyles.tableMessage).className}
            role="status"
          >
            {t`Loading companies…`}
          </div>
        )}
        {companies.status !== 'LoadingFirstPage' &&
          companies.results.length === 0 && (
            <div
              className={
                stylex.props(convexPreviewStyles.tableMessage).className
              }
            >
              <IconBuildingSkyscraper size={24} />
              <strong
                className={
                  stylex.props(convexPreviewStyles.tableMessageStrong).className
                }
              >{t`No companies yet`}</strong>
              <span>{t`Create a company to start building your records.`}</span>
            </div>
          )}
        {(companies.status === 'CanLoadMore' ||
          companies.status === 'LoadingMore') && (
          <div className={stylex.props(convexPreviewStyles.loadMore).className}>
            <button
              type="button"
              className={
                stylex.props(convexPreviewStyles.secondaryButton).className
              }
              disabled={companies.status === 'LoadingMore'}
              onClick={() => companies.loadMore(25)}
            >
              {companies.status === 'LoadingMore' ? t`Loading…` : t`Load more`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export const CompanyDetailPage = () => {
  const { t } = useLingui();
  const { workspaceId, workspaceName } = useWorkspace();
  const { companyId } = useParams({ from: '/object/company/$companyId' });
  const updateCompany = useMutation(api.workspaceCompanies.update);
  const company = useQuery(
    convexQuery(api.workspaceCompanies.get, {
      workspaceId,
      companyId: companyId as Id<'workspaceCompanies'>,
    }),
  );
  const [editingRevision, setEditingRevision] = useState<number | null>(null);

  if (company.isPending) {
    return (
      <div
        className={stylex.props(convexPreviewStyles.page).className}
        role="status"
      >{t`Loading company…`}</div>
    );
  }

  if (company.isError) {
    return (
      <div
        className={stylex.props(convexPreviewStyles.page).className}
        role="alert"
      >
        <h1>{t`Unable to load company`}</h1>
        <p>{t`Check your connection and try again.`}</p>
      </div>
    );
  }

  if (company.data === null) {
    return (
      <div className={stylex.props(convexPreviewStyles.page).className}>
        <h1>{t`Company not found`}</h1>
        <Link to="/objects/companies">{t`Back to companies`}</Link>
      </div>
    );
  }

  const record = company.data;
  const saveCompany = async (values: CompanyFormValues) => {
    if (editingRevision === null) {
      return;
    }

    await updateCompany({
      workspaceId,
      companyId: record._id,
      expectedRevision: editingRevision,
      ...values,
    });
    setEditingRevision(null);
  };

  return (
    <div className={stylex.props(convexPreviewStyles.page).className}>
      <div className={stylex.props(convexPreviewStyles.breadcrumb).className}>
        {workspaceName} /{' '}
        <Link
          className={stylex.props(convexPreviewStyles.breadcrumbLink).className}
          to="/objects/companies"
        >{t`Companies`}</Link>{' '}
        / {record.name}
      </div>
      <header
        className={stylex.props(convexPreviewStyles.pageHeader).className}
      >
        <div>
          <Link
            to="/objects/companies"
            className={stylex.props(convexPreviewStyles.backLink).className}
          >
            <IconChevronLeft size={16} /> {t`Companies`}
          </Link>
          <h1
            className={
              stylex.props(convexPreviewStyles.pageHeaderTitle).className
            }
          >
            {record.name}
          </h1>
        </div>
        {editingRevision === null && (
          <MainButton
            type="button"
            onClick={() => setEditingRevision(record.revision)}
          >
            {t`Edit company`}
          </MainButton>
        )}
      </header>
      {editingRevision !== null ? (
        <section
          className={
            stylex.props(
              convexPreviewStyles.surfaceCard,
              convexPreviewStyles.editor,
            ).className
          }
          aria-label={t`Edit company`}
        >
          <h2
            className={stylex.props(convexPreviewStyles.sectionTitle).className}
          >{t`Edit company`}</h2>
          <CompanyForm
            key={record._id}
            workspaceId={workspaceId}
            initialValues={{
              name: record.name,
              domainName: record.domainName.primaryLinkLabel,
              accountOwnerId: record.accountOwnerId,
            }}
            onSave={saveCompany}
            onCancel={() => setEditingRevision(null)}
          />
        </section>
      ) : (
        <section
          className={
            stylex.props(
              convexPreviewStyles.surfaceCard,
              convexPreviewStyles.details,
            ).className
          }
          aria-label={t`Company details`}
        >
          <h2
            className={stylex.props(convexPreviewStyles.sectionTitle).className}
          >{t`Details`}</h2>
          <dl
            className={stylex.props(convexPreviewStyles.detailsList).className}
          >
            <div
              className={stylex.props(convexPreviewStyles.detailsRow).className}
            >
              <dt
                className={
                  stylex.props(convexPreviewStyles.detailsTerm).className
                }
              >{t`Name`}</dt>
              <dd
                className={
                  stylex.props(convexPreviewStyles.detailsValue).className
                }
              >
                {record.name}
              </dd>
            </div>
            <div
              className={stylex.props(convexPreviewStyles.detailsRow).className}
            >
              <dt
                className={
                  stylex.props(convexPreviewStyles.detailsTerm).className
                }
              >{t`Domain Name`}</dt>
              <dd
                className={
                  stylex.props(convexPreviewStyles.detailsValue).className
                }
              >
                {record.domainName.primaryLinkLabel || '—'}
              </dd>
            </div>
            <div
              className={stylex.props(convexPreviewStyles.detailsRow).className}
            >
              <dt
                className={
                  stylex.props(convexPreviewStyles.detailsTerm).className
                }
              >{t`Account Owner`}</dt>
              <dd
                className={
                  stylex.props(convexPreviewStyles.detailsValue).className
                }
              >
                {record.accountOwnerName ?? '—'}
              </dd>
            </div>
            <div
              className={stylex.props(convexPreviewStyles.detailsRow).className}
            >
              <dt
                className={
                  stylex.props(convexPreviewStyles.detailsTerm).className
                }
              >{t`Created by`}</dt>
              <dd
                className={
                  stylex.props(convexPreviewStyles.detailsValue).className
                }
              >
                {record.createdByName}
              </dd>
            </div>
            <div
              className={stylex.props(convexPreviewStyles.detailsRow).className}
            >
              <dt
                className={
                  stylex.props(convexPreviewStyles.detailsTerm).className
                }
              >{t`Creation date`}</dt>
              <dd
                className={
                  stylex.props(convexPreviewStyles.detailsValue).className
                }
              >
                {formatDate(record.createdAt)}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
};
