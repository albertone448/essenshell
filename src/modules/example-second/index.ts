import { Compass } from 'lucide-react-native';

import { SecondExampleModuleScreen } from '@/modules/example-second/SecondExampleModuleScreen';
import { type ModuleDefinition } from '@/modules/types';

export const secondExampleModule: ModuleDefinition = {
  id: 'example-second',
  name: 'Segundo ejemplo',
  shortName: 'Segundo',
  description: 'Segundo módulo mínimo para probar activación, orden y favoritos.',
  icon: Compass,
  route: '/modules/example-second',
  telegramTag: 'Segundo',
  Screen: SecondExampleModuleScreen,
};
