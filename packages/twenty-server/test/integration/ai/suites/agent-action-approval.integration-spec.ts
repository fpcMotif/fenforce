import { randomUUID } from 'node:crypto';

import gql from 'graphql-tag';
import { callMcpTool } from 'test/integration/graphql/suites/application-role-intersection/utils/call-mcp-tool.util';
import { ALLOWED_ORIGIN } from 'test/integration/graphql/suites/auth/user-sessions/constants/session-origins.constants';
import {
  extractSessionCookie,
  postMetadataOperationWithHeaders,
  signInWithCookieCapture,
} from 'test/integration/graphql/suites/auth/user-sessions/utils/sign-in-with-cookie-capture.util';
import { makeMetadataApiRequest } from 'test/integration/metadata/suites/utils/make-metadata-api-request.util';
import { updateFeatureFlag } from 'test/integration/metadata/suites/utils/update-feature-flag.util';
import { FeatureFlagKey } from 'twenty-shared/types';

type ToolPayload = {
  success: boolean;
  message: string;
  error?: string;
  result?: {
    id?: string;
    count?: number;
    agentActionId?: string;
    agentActionStatus?: string;
  };
};

type Person = { cookieHeader: string; accessToken: string };

const TIM_EMAIL = 'tim@apple.dev';
const JONY_EMAIL = 'jony.ive@apple.dev';

let tim: Person;
let jony: Person;

const DECIDE_AGENT_ACTION = gql`
  mutation DecideAgentAction($id: UUID!, $isApproved: Boolean!) {
    decideAgentAction(id: $id, isApproved: $isApproved) {
      id
      status
    }
  }
`;

const FIND_AGENT_ACTION = gql`
  query FindAgentAction($id: UUID!) {
    agentAction(id: $id) {
      id
      toolName
      arguments
      affectedRecordCount
      affectedRecordNames
      status
      canDecide
    }
  }
`;

const FIND_AGENT_ACTIONS = gql`
  query FindAgentActions {
    agentActions(limit: 100) {
      id
      toolName
      status
    }
  }
`;

// The payload is read whatever isError says: waiting for approval is reported
// to the model as an unsuccessful call.
const callTool = async (
  toolName: string,
  toolArguments: object,
  token: string,
): Promise<ToolPayload> => {
  const { content } = await callMcpTool({ toolName, toolArguments, token });

  return JSON.parse(content[0].text);
};

const executeTool = (
  toolName: string,
  args: object,
  {
    token = tim.accessToken,
    idempotencyKey,
  }: { token?: string; idempotencyKey?: string } = {},
) =>
  callTool(
    'execute_tool',
    { toolName, arguments: args, ...(idempotencyKey && { idempotencyKey }) },
    token,
  );

const runApprovedAction = (agentActionId: string, token = tim.accessToken) =>
  callTool('run_approved_action', { agentActionId }, token);

const signIn = async (email: string): Promise<Person> => {
  const response = await signInWithCookieCapture({
    email,
    originHeader: ALLOWED_ORIGIN,
  });
  const session = extractSessionCookie(response);

  if (session === undefined) {
    throw new Error(`No session cookie for ${email}`);
  }

  return {
    cookieHeader: session.cookieHeader,
    accessToken:
      response.body.data.getAuthTokensFromLoginToken.tokens
        .accessOrWorkspaceAgnosticToken.token,
  };
};

const createCompany = async (name: string): Promise<string> => {
  const { success, result } = await executeTool('create_one_company', { name });

  expect(success).toBe(true);

  return result?.id as string;
};

const countCompanies = async (name: string): Promise<number> => {
  const { success, result } = await executeTool('find_many_companies', {
    select: ['id'],
    name: { eq: name },
  });

  expect(success).toBe(true);

  return Number(result?.count);
};

const requestDeletion = async (
  companyId: string,
  token?: string,
): Promise<string> => {
  const { result } = await executeTool(
    'delete_one_company',
    { id: companyId },
    { token },
  );

  expect(result?.agentActionStatus).toBe('AWAITING_APPROVAL');

  return result?.agentActionId as string;
};

describe('agent action approval (integration)', () => {
  const asPerson = async (
    query: typeof DECIDE_AGENT_ACTION,
    variables: Record<string, unknown>,
    cookieHeader = tim.cookieHeader,
  ) => {
    const { body } = await postMetadataOperationWithHeaders(
      { query, variables },
      { originHeader: ALLOWED_ORIGIN, cookieHeader },
    );

    return body;
  };

  const decide = (id: string, isApproved: boolean, cookieHeader?: string) =>
    asPerson(DECIDE_AGENT_ACTION, { id, isApproved }, cookieHeader);

  beforeAll(async () => {
    await updateFeatureFlag({
      featureFlag: FeatureFlagKey.IS_AGENT_ACTION_APPROVAL_ENABLED,
      value: true,
      expectToFail: false,
    });

    tim = await signIn(TIM_EMAIL);
    jony = await signIn(JONY_EMAIL);
  });

  afterAll(async () => {
    await updateFeatureFlag({
      featureFlag: FeatureFlagKey.IS_AGENT_ACTION_APPROVAL_ENABLED,
      value: false,
      expectToFail: false,
    });
  });

  it('should change nothing until a person approves, then run once', async () => {
    const name = `approval-${randomUUID()}`;
    const agentActionId = await requestDeletion(await createCompany(name));

    expect((await runApprovedAction(agentActionId)).success).toBe(false);
    expect(await countCompanies(name)).toBe(1);

    const decision = await decide(agentActionId, true);

    expect(decision.data?.decideAgentAction?.status).toBe('APPROVED');
    expect(await countCompanies(name)).toBe(1);

    expect((await runApprovedAction(agentActionId)).success).toBe(true);
    expect(await countCompanies(name)).toBe(0);

    const {
      data: { agentAction },
    } = await asPerson(FIND_AGENT_ACTION, { id: agentActionId });

    expect(agentAction).toMatchObject({
      toolName: 'delete_one_company',
      status: 'SUCCEEDED',
      canDecide: false,
    });
  });

  it.each([
    ["the user's own bearer token", () => tim.accessToken],
    ['an API key', () => API_KEY_ACCESS_TOKEN],
  ])('should refuse a decision made with %s', async (_label, getToken) => {
    const name = `self-approval-${randomUUID()}`;
    const agentActionId = await requestDeletion(await createCompany(name));

    const { body } = await makeMetadataApiRequest(
      {
        query: DECIDE_AGENT_ACTION,
        variables: { id: agentActionId, isApproved: true },
      },
      getToken(),
    );

    expect(body.errors).toHaveLength(1);
    expect((await runApprovedAction(agentActionId)).success).toBe(false);
    expect(await countCompanies(name)).toBe(1);
  });

  it('should not let another user see, decide on, or run the action', async () => {
    const name = `other-user-${randomUUID()}`;
    const agentActionId = await requestDeletion(await createCompany(name));

    const found = await asPerson(
      FIND_AGENT_ACTION,
      { id: agentActionId },
      jony.cookieHeader,
    );
    const decision = await decide(agentActionId, true, jony.cookieHeader);

    expect(found.data.agentAction).toBeNull();
    expect(decision.errors).toHaveLength(1);

    await decide(agentActionId, true);

    const otherAgentRun = await runApprovedAction(
      agentActionId,
      API_KEY_ACCESS_TOKEN,
    );

    expect(otherAgentRun.message).toBe('No such approval request');
    expect(await countCompanies(name)).toBe(1);
  });

  it('should let someone who manages API keys decide for an API key', async () => {
    const name = `api-key-${randomUUID()}`;
    const agentActionId = await requestDeletion(
      await createCompany(name),
      API_KEY_ACCESS_TOKEN,
    );

    const decision = await decide(agentActionId, true);

    expect(decision.data?.decideAgentAction?.status).toBe('APPROVED');
    expect(
      (await runApprovedAction(agentActionId, API_KEY_ACCESS_TOKEN)).success,
    ).toBe(true);
    expect(await countCompanies(name)).toBe(0);
  });

  it('should never run a rejected action, nor accept a second decision', async () => {
    const name = `rejected-${randomUUID()}`;
    const agentActionId = await requestDeletion(await createCompany(name));

    await decide(agentActionId, false);

    const secondDecision = await decide(agentActionId, true);

    expect(secondDecision.errors).toHaveLength(1);
    expect((await runApprovedAction(agentActionId)).result).toMatchObject({
      agentActionStatus: 'REJECTED',
    });
    expect(await countCompanies(name)).toBe(1);
  });

  it('should ask only once when an agent repeats the same request', async () => {
    const companyId = await createCompany(`repeat-${randomUUID()}`);

    const agentActionIds = await Promise.all(
      Array.from({ length: 5 }, () => requestDeletion(companyId)),
    );

    expect(new Set(agentActionIds).size).toBe(1);
  });

  it('should execute once when approved runs arrive together', async () => {
    const name = `concurrent-${randomUUID()}`;
    const { result } = await executeTool('upsert_many_companies', {
      records: [{ name }],
    });
    const agentActionId = result?.agentActionId as string;

    await decide(agentActionId, true);
    await Promise.all(
      Array.from({ length: 5 }, () => runApprovedAction(agentActionId)),
    );

    expect(await countCompanies(name)).toBe(1);
  });

  it('should run an approved bulk change on the records the person saw', async () => {
    const name = `bulk-${randomUUID()}`;
    const renamed = `${name}-renamed`;

    await createCompany(name);
    await createCompany(name);

    const { result } = await executeTool('update_many_companies', {
      filter: { name: { eq: name } },
      data: { name: renamed },
    });
    const agentActionId = result?.agentActionId as string;

    await decide(agentActionId, true);

    expect(await countCompanies(renamed)).toBe(0);
    expect((await runApprovedAction(agentActionId)).success).toBe(true);
    expect(await countCompanies(renamed)).toBe(2);
  });

  it('should void an approval when the filter matches other records by then', async () => {
    const name = `scope-${randomUUID()}`;

    await createCompany(name);

    const { result } = await executeTool('update_many_companies', {
      filter: { name: { eq: name } },
      data: { employees: 7 },
    });
    const agentActionId = result?.agentActionId as string;
    const {
      data: { agentAction },
    } = await asPerson(FIND_AGENT_ACTION, { id: agentActionId });

    expect(agentAction).toMatchObject({
      affectedRecordCount: 1,
      affectedRecordNames: [name],
    });

    await decide(agentActionId, true);
    await createCompany(name);

    expect((await runApprovedAction(agentActionId)).message).toContain(
      'would now affect other records',
    );
    expect((await runApprovedAction(agentActionId)).result).toMatchObject({
      agentActionStatus: 'EXPIRED',
    });
  });

  it('should make a retried change once, and refuse a reused key', async () => {
    const name = `retry-${randomUUID()}`;
    const idempotencyKey = randomUUID();

    await Promise.all([
      executeTool('create_one_company', { name }, { idempotencyKey }),
      executeTool('create_one_company', { name }, { idempotencyKey }),
    ]);

    const retried = await executeTool(
      'create_one_company',
      { name },
      { idempotencyKey },
    );
    const reused = await executeTool(
      'create_one_company',
      { name: `${name}-other` },
      { idempotencyKey },
    );

    expect(retried.success).toBe(true);
    expect(reused.message).toBe('This idempotency key was already used');
    expect(await countCompanies(name)).toBe(1);
  });

  it('should list what the agent changed without asking', async () => {
    await createCompany(`listed-${randomUUID()}`);

    const {
      data: { agentActions },
    } = await asPerson(FIND_AGENT_ACTIONS, {});

    expect(agentActions[0]).toMatchObject({
      toolName: 'create_one_company',
      status: 'SUCCEEDED',
    });
  });

  it('should delete right away while the feature is off', async () => {
    const name = `flag-off-${randomUUID()}`;
    const companyId = await createCompany(name);

    await updateFeatureFlag({
      featureFlag: FeatureFlagKey.IS_AGENT_ACTION_APPROVAL_ENABLED,
      value: false,
      expectToFail: false,
    });

    const { success } = await executeTool('delete_one_company', {
      id: companyId,
    });

    expect(success).toBe(true);
    expect(await countCompanies(name)).toBe(0);
  });
});
