import { useDataPort } from '@/ports/data/hooks/useDataPort';

export const useMyCalendarChannels = () => {
  const { useMyCalendarChannels: useMyCalendarChannelsPort } = useDataPort();

  return useMyCalendarChannelsPort();
};
