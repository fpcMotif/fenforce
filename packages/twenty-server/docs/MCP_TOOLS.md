# Adding tools to the MCP server

Every AI client (Claude, ChatGPT, Gemini CLI, Antigravity) uses the same `/mcp` endpoint. A new area, such as ERP orders or office approvals, becomes available to all of them by adding a tool provider. The MCP code does not change.

## Steps

1. Add a category to `ToolCategory` in `packages/twenty-shared/src/ai/constants/tool-category.const.ts`.
2. Add a provider in `src/engine/core-modules/tool-provider/providers/`. `webhook-tool.provider.ts` is the shortest example. `isAvailable` decides who sees the tools, and the service behind it must still check permissions on every call.
3. Register the provider in `tool-provider.module.ts`, in both the factory arguments and `inject`.

The tools then appear in `get_tool_catalog`, `learn_tools` and `execute_tool`.

To list a tool directly, so that a model can call it without `learn_tools`, also add its name to `COMMON_PRELOAD_TOOLS`, `MCP_PRELOADED_TOOL_ANNOTATIONS` and `MCP_TOOL_TITLES`. The in-app chat preloads the same list. Every listed tool costs context in every conversation, so do this only for the few that most conversations need.

## Designing a tool for a model

- Follow the job, not the system. One `get_order_status` that returns the quote, order, shipment and balance beats four tools that each wrap one system.
- Name it `verb_object`, and use the words the person uses.
- Return what the next step needs, and leave out the rest. Clients cut or set aside long results: Claude Code does so above 25,000 tokens.
- An error says what was wrong and what to send instead. The model reads it and retries.
- Mark a tool read-only only when it can never write. ChatGPT, for example, skips its confirmation step for tools with that mark.

`execute_read_tool` covers record reads only. A read-only tool from another provider runs through `execute_tool` and clients may ask before running it, unless it is listed directly with a read-only annotation.

## Two protocol versions

`McpCoreController` serves two revisions of MCP on one endpoint:

- `2026-07-28` (stateless, no `initialize`) goes through `McpStatelessProtocolService` and the official SDK.
- `2025-06-18` keeps the original handler.

Both call `McpProtocolService.handleMCPCoreQuery`, so tools, permissions and results are the same.
