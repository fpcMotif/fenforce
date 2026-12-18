import { useDataPort } from '@/ports/data/hooks/useDataPort';

export const useMyMessageChannels = () => {
  const { useMyMessageChannels: useMyMessageChannelsPort } = useDataPort();

  return useMyMessageChannelsPort();
};
