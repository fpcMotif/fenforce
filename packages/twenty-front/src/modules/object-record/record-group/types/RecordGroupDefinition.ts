import { type ThemeColor } from 'twenty-ui/theme';
export const RecordGroupDefinitionType = {
  Value: 'value',
  NoValue: 'no-value',
} as const;

export type RecordGroupDefinitionType =
  (typeof RecordGroupDefinitionType)[keyof typeof RecordGroupDefinitionType];

export type RecordGroupDefinition = {
  id: string;
  type: RecordGroupDefinitionType;
  title: string;
  value: string | null;
  color: ThemeColor | 'transparent';
  position: number;
  isVisible: boolean;
};
