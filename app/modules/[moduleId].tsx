import { useLocalSearchParams, useRouter } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';

import { useModules } from '@/core/settings';
import { tokens, useTheme } from '@/core/theme';
import { getModuleById } from '@/modules';
import { EmptyState, ScreenContainer } from '@/shared/ui';

export default function ModuleRoute() {
  const { moduleId } = useLocalSearchParams<{ moduleId?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { activeModules } = useModules();

  const resolvedId = Array.isArray(moduleId) ? moduleId[0] : moduleId;
  const moduleDefinition = resolvedId ? getModuleById(resolvedId) : undefined;
  const isActive = Boolean(
    moduleDefinition && activeModules.some((item) => item.definition.id === moduleDefinition.id),
  );

  if (!moduleDefinition || !isActive) {
    return (
      <ScreenContainer edges={['top', 'left', 'right']}>
        <EmptyState
          title="Este módulo no está activo"
          description={
            moduleDefinition
              ? 'Actívalo en Gestión de módulos para verlo aquí.'
              : 'No encontramos el módulo que buscas.'
          }
          icon={
            <LayoutGrid
              size={tokens.icon.size.lg}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
          }
          actionLabel="Gestionar módulos"
          onAction={() => router.push('/settings/modules')}
        />
      </ScreenContainer>
    );
  }

  const ModuleScreen = moduleDefinition.Screen;

  return (
    <ScreenContainer
      edges={['top', 'left', 'right']}
      contentStyle={
        moduleDefinition.contentMaxWidth
          ? { maxWidth: moduleDefinition.contentMaxWidth }
          : undefined
      }
    >
      <ModuleScreen />
    </ScreenContainer>
  );
}
