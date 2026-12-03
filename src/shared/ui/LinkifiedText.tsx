import { Linking, Platform, StyleSheet, Text } from 'react-native';

import { type TextVariant, useTheme } from '@/core/theme';
import { AppText } from '@/shared/ui/AppText';
import { parseTextSegments } from '@/shared/utils/linkUtils';

export interface LinkifiedTextProps {
  text: string;
  variant?: TextVariant;
}

function openExternalUrl(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  void Linking.openURL(url);
}

/**
 * Renders selectable text where detected URLs (http/https/www) are underlined and clickable.
 */
export function LinkifiedText({ text, variant = 'body-sm' }: LinkifiedTextProps) {
  const { colors } = useTheme();
  const segments = parseTextSegments(text);

  return (
    <AppText variant={variant} selectable>
      {segments.map((segment, index) =>
        segment.href ? (
          <Text
            key={`${index}-${segment.href}`}
            accessibilityRole="link"
            onPress={() => openExternalUrl(segment.href as string)}
            style={[
              styles.link,
              { color: colors['brand-text'] },
              Platform.OS === 'web' ? { cursor: 'pointer' } : undefined,
            ]}
          >
            {segment.text}
          </Text>
        ) : (
          <Text key={index}>{segment.text}</Text>
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  link: {
    textDecorationLine: 'underline',
  },
});
