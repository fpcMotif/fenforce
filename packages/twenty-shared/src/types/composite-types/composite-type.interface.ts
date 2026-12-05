import type { FieldMetadataOptions } from '../FieldMetadataOptions';
import type { FieldMetadataType } from '../FieldMetadataType';

export type CompositeProperty<
  Type extends FieldMetadataType = FieldMetadataType,
> = {
  name: string;
  description?: string;
  type: Type;
  hidden: 'input' | 'output' | true | false;
  isRequired: boolean;
  isIncludedInUniqueConstraint?: boolean;
  isArray?: boolean;
  options?: FieldMetadataOptions<Type>;
};

export type CompositeType = {
  type: FieldMetadataType;
  properties: CompositeProperty[];
};
