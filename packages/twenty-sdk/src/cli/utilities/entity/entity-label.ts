import lodash from 'lodash';

export const convertToLabel = (str: string) => {
  const s = lodash.startCase(str).toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
