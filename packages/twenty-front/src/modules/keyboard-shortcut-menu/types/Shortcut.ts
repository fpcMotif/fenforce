export const ShortcutType = {
  Table: 'Table',
  General: 'General',
  SidePanel: 'SidePanel',
} as const;

export type ShortcutType = (typeof ShortcutType)[keyof typeof ShortcutType];

export type Shortcut = {
  label: string;
  type: ShortcutType;
  firstHotKey?: string;
  secondHotKey?: string;
  areSimultaneous: boolean;
};
