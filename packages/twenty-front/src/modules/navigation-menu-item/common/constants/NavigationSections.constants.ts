export const NavigationSections = {
  WORKSPACE: 'workspace',
  FAVORITES: 'favorites',
} as const;

export type NavigationSections =
  (typeof NavigationSections)[keyof typeof NavigationSections];
