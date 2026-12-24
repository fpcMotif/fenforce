import { Field, Int, ObjectType } from '@nestjs/graphql';

import GraphQLJSON from 'graphql-type-json';
import { type AgentActionStatus } from 'twenty-shared/ai';

import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';

@ObjectType('AgentAction')
export class AgentActionDTO {
  @Field(() => UUIDScalarType)
  id: string;

  @Field(() => String)
  toolName: string;

  @Field(() => String)
  toolLabel: string;

  @Field(() => GraphQLJSON)
  arguments: Record<string, unknown>;

  @Field(() => Int, { nullable: true })
  affectedRecordCount: number | null;

  @Field(() => [String])
  affectedRecordNames: string[];

  @Field(() => String)
  status: AgentActionStatus;

  @Field(() => String, { nullable: true })
  outcome: string | null;

  @Field(() => Boolean)
  canDecide: boolean;

  @Field(() => Date)
  createdAt: Date;

  @Field(() => Date, { nullable: true })
  decidedAt: Date | null;

  @Field(() => Date, { nullable: true })
  expiresAt: Date | null;
}
