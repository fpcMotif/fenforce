export const CrudOperationType = {
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  RESTORE: 'RESTORE',
  DESTROY: 'DESTROY',
} as const;

export type CrudOperationType =
  (typeof CrudOperationType)[keyof typeof CrudOperationType];
