import { OnPaceScreen } from '@/modules/onpace/components/OnPaceScreen';
import { OnPaceIcon } from '@/modules/onpace/OnPaceIcon';
import { getOnPaceHomeSummary } from '@/modules/onpace/services/onpaceHomeSummary';
import { type ModuleDefinition } from '@/modules/types';

export const onpaceModule: ModuleDefinition = {
  id: 'onpace',
  name: 'OnPace',
  shortName: 'OnPace',
  description: 'Hábitos con intención, pulso diario y registro mensual',
  icon: OnPaceIcon,
  route: '/modules/onpace',
  telegramTag: 'OnPace',
  Screen: OnPaceScreen,
  contentMaxWidth: 1440,
  getHomeSummary: getOnPaceHomeSummary,
};
