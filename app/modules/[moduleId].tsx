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
          title="Esta miniapp no está activa"
          description={
            moduleDefinition
              ? 'Actívala en Miniapps para verla aquí.'
              : 'No encontramos la miniapp que buscas.'
          }
          icon={
            <LayoutGrid
              size={tokens.icon.size.lg}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
          }
          actionLabel="Gestionar miniapps"
          onAction={() => router.push('/settings/modules')}
        />
      </ScreenContainer>
    );
  }

  const ModuleScreen = moduleDefinition.Screen;
  const QuickAction = moduleDefinition.QuickAction;

  return (
    <ScreenContainer
      edges={['top', 'left', 'right']}
      contentStyle={
        moduleDefinition.contentMaxWidth
          ? { maxWidth: moduleDefinition.contentMaxWidth }
          : undefined
      }
      overlay={QuickAction ? <QuickAction /> : undefined}
    >
      <ModuleScreen />
    </ScreenContainer>
  );
}
