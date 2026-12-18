export const RecordGroupSort = {
  Manual: 'Manual',
  Alphabetical: 'Alphabetical',
  ReverseAlphabetical: 'Reverse Alphabetical',
} as const;

export type RecordGroupSort =
  (typeof RecordGroupSort)[keyof typeof RecordGroupSort];
