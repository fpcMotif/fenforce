import { useCreateActivityRelatedRecordAction } from '@/activities/hooks/useCreateActivityRelatedRecordAction';
import { WidgetActionRelatedRecord } from '@/page-layout/widgets/components/WidgetActionRelatedRecord';
import { useTargetRecord } from '@/ui/layout/contexts/useTargetRecord';
import { type CoreObjectNameSingular } from 'twenty-shared/types';

type WidgetActionActivityCreateProps = {
  activityObjectNameSingular:
    | typeof CoreObjectNameSingular.Note
    | typeof CoreObjectNameSingular.Task;
};

export const WidgetActionActivityCreate = ({
  activityObjectNameSingular,
}: WidgetActionActivityCreateProps) => {
  const targetRecord = useTargetRecord();
  const binding = useCreateActivityRelatedRecordAction({
    targetRecord,
    activityObjectNameSingular,
  });

  return <WidgetActionRelatedRecord binding={binding} />;
};
