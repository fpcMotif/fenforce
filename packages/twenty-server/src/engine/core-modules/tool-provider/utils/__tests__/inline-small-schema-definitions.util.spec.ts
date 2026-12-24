import { inlineSmallSchemaDefinitions } from 'src/engine/core-modules/tool-provider/utils/inline-small-schema-definitions.util';

describe('inlineSmallSchemaDefinitions', () => {
  it('should replace references to small definitions and keep their descriptions', () => {
    expect(
      inlineSmallSchemaDefinitions({
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          eq: { description: 'Equals', $ref: '#/$defs/text' },
          neq: { description: 'Not equals', $ref: '#/$defs/text' },
        },
        $defs: { text: { type: 'string' } },
      }),
    ).toEqual({
      type: 'object',
      properties: {
        eq: { type: 'string', description: 'Equals' },
        neq: { type: 'string', description: 'Not equals' },
      },
    });
  });

  it('should keep a large definition shared when it is used more than once', () => {
    const address = {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name in English' },
        country: { type: 'string', description: 'ISO country code' },
      },
    };
    const schema = {
      type: 'object',
      properties: {
        billing: { $ref: '#/$defs/address' },
        shipping: { $ref: '#/$defs/address' },
      },
      $defs: { address },
    };

    expect(inlineSmallSchemaDefinitions(schema)).toEqual(schema);
  });

  it('should keep recursive definitions resolvable', () => {
    const result = inlineSmallSchemaDefinitions({
      type: 'object',
      properties: { not: { $ref: '#/$defs/filter' } },
      $defs: {
        filter: {
          type: 'object',
          properties: {
            name: { $ref: '#/$defs/text' },
            not: { $ref: '#/$defs/filter' },
          },
        },
        text: { type: 'string' },
      },
    });

    expect(result).toEqual({
      type: 'object',
      properties: { not: { $ref: '#/$defs/filter' } },
      $defs: {
        filter: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            not: { $ref: '#/$defs/filter' },
          },
        },
      },
    });
  });

  it('should not mistake a property called $ref for a reference', () => {
    const schema = {
      type: 'object',
      properties: { $ref: { type: 'string' } },
      $defs: {},
    };

    expect(inlineSmallSchemaDefinitions(schema)).toEqual({
      type: 'object',
      properties: { $ref: { type: 'string' } },
    });
  });
});
