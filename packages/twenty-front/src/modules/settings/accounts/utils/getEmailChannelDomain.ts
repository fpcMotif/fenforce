import { isDefined } from 'twenty-shared/utils';
export const getEmailChannelDomain = (
  handle: string | null | undefined,
): string | undefined => {
  if (!isDefined(handle)) {
    return undefined;
  }

  const lastAtIndex = handle.lastIndexOf('@');

  if (lastAtIndex === -1) {
    return undefined;
  }

  return handle.slice(lastAtIndex + 1).toLowerCase();
};
