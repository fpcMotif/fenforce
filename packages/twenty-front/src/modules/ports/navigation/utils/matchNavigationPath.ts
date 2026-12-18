const normalizePathname = (pathname: string): string => {
  if (!pathname) {
    return '/';
  }

  const withoutQueryOrHash = pathname.split(/[?#]/)[0] ?? '/';
  const withLeadingSlash = withoutQueryOrHash.startsWith('/')
    ? withoutQueryOrHash
    : `/${withoutQueryOrHash}`;

  if (withLeadingSlash.length > 1 && withLeadingSlash.endsWith('/')) {
    return withLeadingSlash.slice(0, -1);
  }

  return withLeadingSlash;
};

export const resolveNavigationPathname = (to: string): string => {
  if (!to) {
    return '/';
  }

  return normalizePathname(to);
};

export const matchNavigationPath = ({
  currentPathname,
  targetPath,
  end = true,
}: {
  currentPathname: string;
  targetPath: string;
  end?: boolean;
}): boolean => {
  const normalizedCurrent = normalizePathname(currentPathname);
  const normalizedTarget = normalizePathname(targetPath);

  if (end) {
    return normalizedCurrent === normalizedTarget;
  }

  if (normalizedTarget === '/') {
    return true;
  }

  return (
    normalizedCurrent === normalizedTarget ||
    normalizedCurrent.startsWith(`${normalizedTarget}/`)
  );
};
