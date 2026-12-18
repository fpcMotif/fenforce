import path from 'path';

// esbuild's JS API does not inherit isolated workspace paths; tests set
// TWENTY_SDK_ESBUILD_NODE_PATHS so fixtures resolve workspace packages without
// affecting Node's native createRequire resolution.
export const getEsbuildNodePaths = (): string[] | undefined => {
  const nodePath = process.env.TWENTY_SDK_ESBUILD_NODE_PATHS;

  if (!nodePath) {
    return undefined;
  }

  const paths = nodePath.split(path.delimiter).filter(Boolean);

  return paths.length > 0 ? paths : undefined;
};
