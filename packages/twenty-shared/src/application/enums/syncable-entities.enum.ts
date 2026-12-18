export const SyncableEntity = {
  Object: 'object',
  Field: 'field',
  LogicFunction: 'logicFunction',
  FrontComponent: 'frontComponent',
  Role: 'role',
  Skill: 'skill',
  Agent: 'agent',
  ConnectionProvider: 'connectionProvider',
  View: 'view',
  ViewField: 'viewField',
  NavigationMenuItem: 'navigationMenuItem',
  PageLayout: 'pageLayout',
  PageLayoutTab: 'pageLayoutTab',
  PageLayoutWidget: 'pageLayoutWidget',
  CommandMenuItem: 'commandMenuItem',
  TimelineActivityType: 'timelineActivityType',
  SettingsMenuItem: 'settingsMenuItem',
} as const;

export type SyncableEntity =
  (typeof SyncableEntity)[keyof typeof SyncableEntity];
