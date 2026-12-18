export const ConfigVariablesMaskingStrategies = {
  LAST_N_CHARS: 'LAST_N_CHARS',
  HIDE_PASSWORD: 'HIDE_PASSWORD',
} as const;

export type ConfigVariablesMaskingStrategies =
  (typeof ConfigVariablesMaskingStrategies)[keyof typeof ConfigVariablesMaskingStrategies];
