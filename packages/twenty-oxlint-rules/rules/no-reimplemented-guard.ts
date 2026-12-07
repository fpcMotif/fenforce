import { defineRule } from '@oxlint/plugins';

export const RULE_NAME = 'no-reimplemented-guard';

const SHARED_GUARD_NAMES = new Set([
  'isDefined',
  'isNonEmptyArray',
  'isPlainObject',
  'isNonEmptyString',
  'isString',
  'isNull',
  'isObject',
]);

const GUARD_OWNER_FILE_REGEX = /\/packages\/twenty-shared\/src\/utils\//;

const isNullLiteral = (node: any): boolean =>
  node?.type === 'Literal' && node.value === null && node.raw === 'null';

const isUndefinedIdentifier = (node: any): boolean =>
  node?.type === 'Identifier' && node.name === 'undefined';

type NullishComparison = {
  subject: any;
  comparedTo: 'null' | 'undefined';
  isNegated: boolean;
};

const readNullishComparison = (node: any): NullishComparison | undefined => {
  if (node?.type !== 'BinaryExpression') {
    return undefined;
  }

  const isNegated = node.operator === '!==';

  if (!isNegated && node.operator !== '===') {
    return undefined;
  }

  for (const [subject, compared] of [
    [node.left, node.right],
    [node.right, node.left],
  ]) {
    if (isNullLiteral(compared)) {
      return { subject, comparedTo: 'null', isNegated };
    }

    if (isUndefinedIdentifier(compared)) {
      return { subject, comparedTo: 'undefined', isNegated };
    }
  }

  return undefined;
};

export const rule = defineRule({
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Use the shared guards instead of writing a nullish double check or redefining a guard locally',
    },
    fixable: 'code',
    schema: [],
    messages: {
      useIsDefined:
        "Use {{ replacement }} with isDefined from 'twenty-shared/utils' instead of comparing to both null and undefined.",
      guardRedefined:
        "'{{ name }}' already exists. Import isDefined, isNonEmptyArray and isPlainObject from 'twenty-shared/utils', and isNonEmptyString, isString, isNull and isObject from '@sniptt/guards'.",
    },
  },
  create: (context) => {
    if (GUARD_OWNER_FILE_REGEX.test(context.filename)) {
      return {};
    }

    const reportRedefinition = (identifier: any) => {
      if (
        identifier?.type !== 'Identifier' ||
        !SHARED_GUARD_NAMES.has(identifier.name)
      ) {
        return;
      }

      context.report({
        node: identifier,
        messageId: 'guardRedefined',
        data: { name: identifier.name },
      });
    };

    return {
      FunctionDeclaration: (node: any) => reportRedefinition(node.id),
      VariableDeclarator: (node: any) => {
        if (
          node.init?.type === 'ArrowFunctionExpression' ||
          node.init?.type === 'FunctionExpression'
        ) {
          reportRedefinition(node.id);
        }
      },
      LogicalExpression: (node: any) => {
        const left = readNullishComparison(node.left);
        const right = readNullishComparison(node.right);

        if (
          left === undefined ||
          right === undefined ||
          left.comparedTo === right.comparedTo ||
          left.isNegated !== right.isNegated
        ) {
          return;
        }

        const expectedOperator = left.isNegated ? '&&' : '||';

        if (node.operator !== expectedOperator) {
          return;
        }

        const subjectText = context.sourceCode.getText(left.subject);

        if (subjectText !== context.sourceCode.getText(right.subject)) {
          return;
        }

        const replacement = left.isNegated
          ? `isDefined(${subjectText})`
          : `!isDefined(${subjectText})`;

        context.report({
          node,
          messageId: 'useIsDefined',
          data: { replacement },
          fix: (fixer: any) => fixer.replaceText(node, replacement),
        });
      },
    };
  },
});
