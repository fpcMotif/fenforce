type PathParamValue = string | null | undefined;

export type PathParam<Path extends string> = Path extends `${infer _Start}/*`
  ? '*' | PathParam<_Start>
  : Path extends `${infer _Start}:${infer Param}/${infer Rest}`
    ?
        | (Param extends `${infer OptionalParam}?` ? OptionalParam : Param)
        | PathParam<Rest>
    : Path extends `${infer _Start}:${infer Param}`
      ? Param extends `${infer OptionalParam}?`
        ? OptionalParam
        : Param
      : never;

export const generatePath = (
  originalPath: string,
  params: Record<string, PathParamValue> = {},
): string => {
  let path = originalPath;

  if (path.endsWith('*') && path !== '*' && !path.endsWith('/*')) {
    path = path.replace(/\*$/, '/*');
  }

  const prefix = path.startsWith('/') ? '/' : '';
  const stringify = (value: PathParamValue) =>
    value === null || value === undefined ? '' : String(value);

  const segments = path
    .split(/\/+/)
    .map((segment, index, array) => {
      const isLastSegment = index === array.length - 1;

      if (isLastSegment && segment === '*') {
        const star = '*';

        return stringify(params[star]);
      }

      const keyMatch = segment.match(/^:([\w-]+)(\??)$/);

      if (keyMatch) {
        const [, key, optional] = keyMatch;
        const param = params[key];

        if (optional === '?' && (param === undefined || param === null)) {
          return '';
        }

        if (param === undefined || param === null) {
          throw new Error(`Missing ":${key}" param`);
        }

        return stringify(param);
      }

      return segment;
    })
    .filter((segment) => Boolean(segment));

  return prefix + segments.join('/');
};
