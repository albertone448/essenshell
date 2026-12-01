import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme, tokens } from '@/core/theme/tokens';

export default function IndexScreen() {
  const colorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = theme(colorScheme);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors['border-subtle'],
          },
        ]}
      >
        <Text style={[styles.overline, { color: colors['brand-text'] }]}>ESSENSHELL</Text>
        <Text style={[styles.title, { color: colors['text-primary'] }]}>Base lista</Text>
        <Text style={[styles.body, { color: colors['text-secondary'] }]}>
          Tu espacio. Todo en uno. El núcleo y los tokens de diseño están conectados.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.space['6'],
  },
  card: {
    width: '100%',
    maxWidth: tokens.layout.contentMaxWidth,
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.lg,
    padding: tokens.space['6'],
    gap: tokens.space['2'],
  },
  overline: {
    fontSize: tokens.type.overline.size,
    lineHeight: tokens.type.overline.lineHeight,
    fontWeight: String(tokens.type.overline.weight) as '600',
    letterSpacing: tokens.type.overline.letterSpacing,
  },
  title: {
    fontSize: tokens.type['title-1'].size,
    lineHeight: tokens.type['title-1'].lineHeight,
    fontWeight: String(tokens.type['title-1'].weight) as '600',
    letterSpacing: tokens.type['title-1'].letterSpacing,
  },
  body: {
    fontSize: tokens.type.body.size,
    lineHeight: tokens.type.body.lineHeight,
    fontWeight: String(tokens.type.body.weight) as '400',
  },
});
