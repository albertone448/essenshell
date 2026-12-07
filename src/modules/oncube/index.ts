import { OnCubeScreen } from '@/modules/oncube/components/OnCubeScreen';
import { OnCubeIcon } from '@/modules/oncube/OnCubeIcon';
import { getOnCubeHomeSummary } from '@/modules/oncube/services/oncubeHomeSummary';
import { type ModuleDefinition } from '@/modules/types';

export const oncubeModule: ModuleDefinition = {
  id: 'oncube',
  name: 'OnCube',
  shortName: 'OnCube',
  description: 'Cronómetro, scrambles y tiempos de cubo Rubik',
  icon: OnCubeIcon,
  route: '/modules/oncube',
  telegramTag: 'OnCube',
  Screen: OnCubeScreen,
  getHomeSummary: getOnCubeHomeSummary,
};
