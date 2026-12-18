import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { detectCalendarStartDay } from '@/localization/utils/detection/detectCalendarStartDay';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { CalendarStartDay } from 'twenty-shared/constants';
import {
  convertCalendarStartDayNonIsoNumberToFirstDayOfTheWeek,
  type RelativeDateFilter,
} from 'twenty-shared/utils';

export const useGetRelativeDateFilterWithUserTimezone = () => {
  const { userTimezone } = useUserTimezone();
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);

  const getRelativeDateFilterWithUserTimezone = (
    relativeDateFilter: RelativeDateFilter,
  ): RelativeDateFilter => {
    const resolvedCalendarStartDay =
      convertCalendarStartDayNonIsoNumberToFirstDayOfTheWeek(
        (currentWorkspaceMember?.calendarStartDay ??
          CalendarStartDay.SYSTEM) as CalendarStartDay,
        detectCalendarStartDay(),
      );

    return {
      ...relativeDateFilter,
      timezone: userTimezone,
      firstDayOfTheWeek: resolvedCalendarStartDay,
    };
  };

  return {
    getRelativeDateFilterWithUserTimezone,
  };
};
