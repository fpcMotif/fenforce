import { isDefined, isPlainObject } from 'twenty-shared/utils';

const DEFINITION_REF_PREFIX = '#/$defs/';

// A reference costs about this much text, so a shorter definition is cheaper
// to repeat than to point at.
const MAX_REPEATED_DEFINITION_LENGTH = 60;

type JsonSchemaNode = Record<string, unknown>;

const getReferencedDefinitionName = (node: JsonSchemaNode) =>
  typeof node.$ref === 'string' && node.$ref.startsWith(DEFINITION_REF_PREFIX)
    ? node.$ref.slice(DEFINITION_REF_PREFIX.length)
    : undefined;

const collectReferences = (value: unknown, references: string[] = []) => {
  if (Array.isArray(value)) {
    value.forEach((item) => collectReferences(item, references));
  } else if (isPlainObject(value)) {
    const name = getReferencedDefinitionName(value);

    if (isDefined(name)) {
      references.push(name);
    }

    Object.values(value).forEach((item) => collectReferences(item, references));
  }

  return references;
};

// Generated record schemas put every scalar behind its own $ref, which makes
// them long and forces the model to chase pointers.
export const inlineSmallSchemaDefinitions = (schema: object): object => {
  const { $defs, $schema: _dialect, ...root } = schema as JsonSchemaNode;

  if (!isPlainObject($defs)) {
    return root;
  }

  const definitions = $defs as Record<string, unknown>;
  const references = collectReferences([root, Object.values(definitions)]);

  const inline = (value: unknown, ancestors: string[]): unknown => {
    if (Array.isArray(value)) {
      return value.map((item) => inline(item, ancestors));
    }

    if (!isPlainObject(value)) {
      return value;
    }

    const name = getReferencedDefinitionName(value);
    const definition = isDefined(name) ? definitions[name] : undefined;

    if (
      isDefined(name) &&
      isPlainObject(definition) &&
      !ancestors.includes(name)
    ) {
      const isUsedOnce =
        references.filter((reference) => reference === name).length === 1;
      const inlined = inline(definition, [...ancestors, name]);

      if (
        isUsedOnce ||
        JSON.stringify(inlined).length <= MAX_REPEATED_DEFINITION_LENGTH
      ) {
        const { $ref: _reference, ...siblings } = value;

        return { ...(inlined as JsonSchemaNode), ...siblings };
      }
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        inline(item, ancestors),
      ]),
    );
  };

  const inlinedRoot = inline(root, []) as JsonSchemaNode;
  const keptDefinitions: Record<string, unknown> = {};
  const pendingNames = collectReferences(inlinedRoot);

  while (pendingNames.length > 0) {
    const name = pendingNames.pop() as string;

    if (name in keptDefinitions || !(name in definitions)) {
      continue;
    }

    keptDefinitions[name] = inline(definitions[name], [name]);
    collectReferences(keptDefinitions[name], pendingNames);
  }

  return Object.keys(keptDefinitions).length > 0
    ? { ...inlinedRoot, $defs: keptDefinitions }
    : inlinedRoot;
};
