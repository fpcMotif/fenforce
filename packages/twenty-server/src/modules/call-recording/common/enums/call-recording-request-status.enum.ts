export const CallRecordingRequestStatus = {
  REQUESTED: 'REQUESTED',
  CANCELED: 'CANCELED',
} as const;

export type CallRecordingRequestStatus =
  (typeof CallRecordingRequestStatus)[keyof typeof CallRecordingRequestStatus];
