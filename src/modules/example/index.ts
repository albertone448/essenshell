import { Layers } from 'lucide-react-native';

import { ExampleModuleScreen } from '@/modules/example/ExampleModuleScreen';
import { type ModuleDefinition } from '@/modules/types';

export const exampleModule: ModuleDefinition = {
  id: 'example',
  name: 'Módulo de ejemplo',
  shortName: 'Ejemplo',
  description: 'Plantilla base para validar el registro de módulos y la navegación.',
  icon: Layers,
  route: '/modules/example',
  telegramTag: 'Ejemplo',
  Screen: ExampleModuleScreen,
};
