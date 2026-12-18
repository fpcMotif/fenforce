export const MeterDriver = {
  OpenTelemetry: 'opentelemetry',
  Console: 'console',
  Prometheus: 'prometheus',
} as const;

export type MeterDriver = (typeof MeterDriver)[keyof typeof MeterDriver];
