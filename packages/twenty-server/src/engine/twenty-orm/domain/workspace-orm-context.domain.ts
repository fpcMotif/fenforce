export type WorkspaceEntityConstructor<TData = Record<string, unknown>> = {
  name: string;
  new (...args: never[]): TData;
};

export const resolveObjectMetadataNameFromTarget = <TData>(
  target: WorkspaceEntityConstructor<TData> | string,
  convertClassName: (className: string) => string,
): string => {
  if (typeof target === 'string') {
    return target;
  }

  return convertClassName(target.name);
};

export const createEmptyFlatEntityMaps = <TEntity>() => ({
  byUniversalIdentifier: {} as Record<string, TEntity>,
  universalIdentifierById: {} as Record<string, string>,
  universalIdentifiersByApplicationId: {} as Record<string, string[]>,
});
