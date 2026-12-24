import { LIST_OBJECT_METADATA_NAMES_TOOL_NAME } from 'src/engine/api/mcp/tools/list-object-metadata-names.tool';
import { LIST_SKILLS_TOOL_NAME } from 'src/engine/api/mcp/tools/list-skills.tool';
import {
  EXECUTE_READ_TOOL_TOOL_NAME,
  EXECUTE_TOOL_TOOL_NAME,
  LEARN_TOOLS_TOOL_NAME,
  LOAD_SKILL_TOOL_NAME,
} from 'src/engine/core-modules/tool-provider/tools';
import { GET_TOOL_CATALOG_TOOL_NAME } from 'src/engine/core-modules/tool-provider/tools/get-tool-catalog.tool';

// Shown to people by the client, for example in ChatGPT's and Claude's
// approval prompts.
export const MCP_TOOL_TITLES: Record<string, string> = {
  search_help_center: 'Search the help center',
  [GET_TOOL_CATALOG_TOOL_NAME]: 'Browse available tools',
  [EXECUTE_READ_TOOL_TOOL_NAME]: 'Read CRM records',
  [EXECUTE_TOOL_TOOL_NAME]: 'Run a CRM tool',
  [LOAD_SKILL_TOOL_NAME]: 'Load instructions',
  [LIST_OBJECT_METADATA_NAMES_TOOL_NAME]: 'List record types',
  [LIST_SKILLS_TOOL_NAME]: 'List instructions',
  [LEARN_TOOLS_TOOL_NAME]: 'Look up tool inputs',
};
