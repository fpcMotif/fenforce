import { isNull, isUndefined } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Option, Schema } from 'effect';

export const decodeConvexPage = <
  TSchema extends Schema.Top & { readonly DecodingServices: never },
>(
  itemSchema: TSchema,
  raw: Value | null | undefined,
): Option.Option<{
  readonly items: readonly TSchema['Type'][];
  readonly isDone: boolean;
  readonly continueCursor: string;
}> => {
  if (isNull(raw) || isUndefined(raw)) {
    return Option.none();
  }

  const pageSchema = Schema.Struct({
    page: Schema.Array(itemSchema),
    isDone: Schema.Boolean,
    continueCursor: Schema.String,
  });

  const decoded = Schema.decodeUnknownOption(pageSchema)(raw);

  if (Option.isNone(decoded)) {
    return Option.none();
  }

  return Option.some({
    items: decoded.value.page,
    isDone: decoded.value.isDone,
    continueCursor: decoded.value.continueCursor,
  });
};

export const mergeById = <TItem>(
  existing: readonly TItem[],
  incoming: readonly TItem[],
  getId: (item: TItem) => string,
): TItem[] => {
  const seen = new Set(existing.map(getId));
  const merged = [...existing];

  for (const item of incoming) {
    const id = getId(item);

    if (!seen.has(id)) {
      seen.add(id);
      merged.push(item);
    }
  }

  return merged;
};
