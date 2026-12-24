import { type ToolIndexEntry } from 'src/engine/core-modules/tool-provider/types/tool-index-entry.type';

const READ_ONLY_CRUD_OPERATIONS = ['find_many', 'find_one', 'group_by'];

// Judged by what the entry executes, never by its name: an app can name a
// tool "find_something" and still write.
export const isReadOnlyToolEntry = ({
  executionRef,
}: Pick<ToolIndexEntry, 'executionRef'>): boolean =>
  executionRef.kind === 'database_crud' &&
  READ_ONLY_CRUD_OPERATIONS.includes(executionRef.operation);
