// NFKC folds the full-width digits and letters common in Chinese input.
export const normalizeText = (text: string) =>
  text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
