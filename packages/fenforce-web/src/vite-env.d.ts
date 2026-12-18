declare module '*.css' {}

interface ImportMetaEnv {
  readonly VITE_FENFORCE_CONVEX_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
