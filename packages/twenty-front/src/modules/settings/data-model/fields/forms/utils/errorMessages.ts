export const errors = {
  LabelNotUnique: 'LABEL_NOT_UNIQUE',
  LabelNotFormattable: 'LABEL_NOT_FORMATTABLE',
  LabelEmpty: 'LABEL_EMPTY',
} as const;

export type errors = (typeof errors)[keyof typeof errors];

export const getErrorMessageFromError = (error?: string) => {
  switch (error) {
    case errors.LabelEmpty:
      return 'Name cannot be empty.';
    case errors.LabelNotFormattable:
      return 'Name should start with a letter.';
    case errors.LabelNotUnique:
      return 'This name is already used.';
    default:
      return '';
  }
};
