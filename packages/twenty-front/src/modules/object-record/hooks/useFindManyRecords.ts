import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { useDataPort } from '@/ports/data/hooks/useDataPort';
import { type UseFindManyRecordsPortParams } from '@/ports/data/types/DataPort';

export type UseFindManyRecordsParams<T> = UseFindManyRecordsPortParams<T>;

export const useFindManyRecords = <T extends ObjectRecord = ObjectRecord>(
  params: UseFindManyRecordsParams<T>,
) => {
  const dataPort = useDataPort();

  return dataPort.useFindManyRecords<T>(params);
};
