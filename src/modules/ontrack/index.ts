import { OnTrackQuickCaptureFab } from '@/modules/ontrack/components/OnTrackQuickCaptureFab';
import { OnTrackScreen } from '@/modules/ontrack/components/OnTrackScreen';
import { OnTrackIcon } from '@/modules/ontrack/OnTrackIcon';
import { getOnTrackHomeSummary } from '@/modules/ontrack/services/ontrackHomeSummary';
import { type ModuleDefinition } from '@/modules/types';

export const ontrackModule: ModuleDefinition = {
  id: 'ontrack',
  name: 'OnTrack',
  shortName: 'OnTrack',
  description: 'Tareas, eventos y recordatorios',
  icon: OnTrackIcon,
  route: '/modules/ontrack',
  telegramTag: 'OnTrack',
  Screen: OnTrackScreen,
  getHomeSummary: getOnTrackHomeSummary,
  QuickAction: OnTrackQuickCaptureFab,
};
