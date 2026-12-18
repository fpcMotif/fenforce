import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { useNavigationPort } from '@/ports/navigation/hooks/useNavigationPort';
import { isDefined } from 'twenty-shared/utils';

export const useRecordShowPage = (
  propsObjectNameSingular: string,
  propsObjectRecordId: string,
) => {
  const { useParams } = useNavigationPort();
  const {
    objectNameSingular: paramObjectNameSingular,
    objectRecordId: paramObjectRecordId,
  } = useParams();

  const objectNameSingular = propsObjectNameSingular ?? paramObjectNameSingular;
  const objectRecordId = propsObjectRecordId ?? paramObjectRecordId;

  if (!isDefined(objectNameSingular) || !isDefined(objectRecordId)) {
    throw new Error('Object name or Record id is not defined');
  }

  const { objectMetadataItem } = useObjectMetadataItem({ objectNameSingular });

  return {
    objectNameSingular,
    objectRecordId,
    objectMetadataItem,
  };
};
