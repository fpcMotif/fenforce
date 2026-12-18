import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { useDataPort } from '@/ports/data/hooks/useDataPort';
import { type UseCreateOneRecordPortParams } from '@/ports/data/types/DataPort';

type useCreateOneRecordProps = UseCreateOneRecordPortParams;

export const useCreateOneRecord = <
  CreatedObjectRecord extends ObjectRecord = ObjectRecord,
>(
  params: useCreateOneRecordProps,
) => {
  const dataPort = useDataPort();

  return dataPort.useCreateOneRecord<CreatedObjectRecord>(params);
};
