import { X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText } from '@/shared/ui';

export interface GlossaryModalProps {
  visible: boolean;
  onClose: () => void;
}

interface MetricEntry {
  code: string;
  title: string;
  description: string;
  note?: string;
}

const METRICS: readonly MetricEntry[] = [
  {
    code: 'PB',
    title: 'Mejor tiempo (Personal Best)',
    description: 'Tu marca más rápida registrada en ese cubo.',
  },
  {
    code: 'Ao5',
    title: 'Promedio de 5 (Average of 5)',
    description:
      'Toma tus últimos 5 tiempos, descarta el más rápido y el más lento, y promedia los 3 del medio. Así refleja tu ritmo real sin que una suerte o un tropiezo alteren el resultado.',
    note: 'Se calcula a partir de 5 tiempos guardados.',
  },
  {
    code: 'Mo3',
    title: 'Media de 3 (Mean of 3)',
    description:
      'Promedio directo de tus últimos 3 tiempos, sin descartar ninguno. Lo encontrarás dentro del historial completo.',
    note: 'Se calcula a partir de 3 tiempos guardados.',
  },
];

const FACES: readonly { letter: string; label: string }[] = [
  { letter: 'U', label: 'Arriba' },
  { letter: 'D', label: 'Abajo' },
  { letter: 'L', label: 'Izquierda' },
  { letter: 'R', label: 'Derecha' },
  { letter: 'F', label: 'Frente' },
  { letter: 'B', label: 'Atrás' },
];

const TURNS: readonly { symbol: string; title: string; detail: string }[] = [
  { symbol: 'R', title: 'Giro horario (90°)', detail: 'Un cuarto de vuelta en sentido del reloj.' },
  {
    symbol: "R'",
    title: 'Giro antihorario (90°)',
    detail: 'Un cuarto de vuelta en sentido contrario al reloj.',
  },
  { symbol: 'R2', title: 'Media vuelta (180°)', detail: 'Dos giros seguidos en la misma cara.' },
];

const SPECIAL_NOTATIONS: readonly { symbol: string; title: string; detail: string }[] = [
  {
    symbol: 'Rw',
    title: 'Giros anchos (4x4 y 5x5)',
    detail:
      'La "w" (Uw, Dw, Lw, Rw, Fw, Bw) indica girar juntas las dos capas exteriores de esa cara. Acepta los mismos modificadores (\' y 2).',
  },
  {
    symbol: 'U R',
    title: 'Capas en Pyraminx',
    detail:
      "Las mayúsculas U, R, L y B giran las capas principales de la pirámide. Solo usan giro horario o antihorario ('), sin 2.",
  },
  {
    symbol: 'u r',
    title: 'Puntas en Pyraminx',
    detail:
      'Las minúsculas u, r, l y b giran solo la punta pequeña correspondiente al final del scramble.',
  },
];

const TIPS: readonly string[] = [
  'Para iniciar el cronómetro, mantén presionado el área (o la barra espaciadora) y suelta cuando estés listo. Toca o pulsa cualquier tecla para detenerlo.',
  'Si te equivocas al mezclar, pulsa "Otro scramble" antes de empezar para generar una nueva secuencia.',
  'Desactivar un cubo en la opción Cubos solo lo oculta de tu lista: tus tiempos y marcas se conservan intactos.',
];

/** Clean, user-friendly guide explaining cubing metrics, scramble notation, and timer usage. */
export function GlossaryModal({ visible, onClose }: GlossaryModalProps) {
  const { width } = useWindowDimensions();
  const { colors, reduceMotion } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar guía de OnCube"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            {
              backgroundColor: colors['surface-raised'],
              borderColor: colors['border-subtle'],
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors['border-subtle'] }]}>
            <View style={styles.headerCopy}>
              <AppText variant="title-2">Guía de OnCube</AppText>
              <AppText variant="body-sm" tone="secondary">
                Métricas, notación de mezcla y uso del cronómetro
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar guía de OnCube"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-secondary']}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {/* Section 1: Metrics */}
            <View style={styles.section}>
              <AppText variant="overline" tone="brand">
                MÉTRICAS
              </AppText>
              <View style={styles.stack}>
                {METRICS.map((item) => (
                  <View
                    key={item.code}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors['border-subtle'],
                      },
                    ]}
                  >
                    <View style={styles.metricTitleRow}>
                      <View style={[styles.codePill, { backgroundColor: colors['brand-subtle'] }]}>
                        <AppText variant="caption" tone="brand" style={styles.mono}>
                          {item.code}
                        </AppText>
                      </View>
                      <AppText variant="body-strong" style={styles.flexOne}>
                        {item.title}
                      </AppText>
                    </View>
                    <AppText variant="body-sm" tone="secondary">
                      {item.description}
                    </AppText>
                    {item.note ? (
                      <AppText variant="caption" tone="tertiary">
                        {item.note}
                      </AppText>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>

            {/* Section 2: Scramble & Notation */}
            <View style={styles.section}>
              <AppText variant="overline" tone="brand">
                CÓMO LEER UN SCRAMBLE (MEZCLA)
              </AppText>
              <AppText variant="body-sm" tone="secondary">
                El scramble es la secuencia de giros para mezclar el cubo de forma justa antes de
                cada intento. Cada letra indica qué cara girar:
              </AppText>

              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <View style={styles.facesGrid}>
                  {FACES.map((face) => (
                    <View key={face.letter} style={styles.faceItem}>
                      <View
                        style={[styles.letterBadge, { backgroundColor: colors['brand-subtle'] }]}
                      >
                        <AppText variant="body-strong" tone="brand" style={styles.mono}>
                          {face.letter}
                        </AppText>
                      </View>
                      <AppText variant="body-sm">{face.label}</AppText>
                    </View>
                  ))}
                </View>
                <AppText variant="caption" tone="tertiary">
                  En el cubo 2x2 solo se utilizan las caras U, R y F.
                </AppText>
              </View>

              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <AppText variant="caption" tone="secondary">
                  Dirección del giro (imaginando que miras esa cara de frente):
                </AppText>
                <View style={styles.turnsList}>
                  {TURNS.map((turn, index) => (
                    <View
                      key={turn.symbol}
                      style={[
                        styles.turnRow,
                        index > 0
                          ? {
                              borderTopWidth: tokens.border.hairline,
                              borderTopColor: colors['border-subtle'],
                            }
                          : undefined,
                      ]}
                    >
                      <View
                        style={[styles.turnBadge, { backgroundColor: colors['surface-sunken'] }]}
                      >
                        <AppText variant="body-strong" style={styles.mono}>
                          {turn.symbol}
                        </AppText>
                      </View>
                      <View style={styles.flexOne}>
                        <AppText variant="label">{turn.title}</AppText>
                        <AppText variant="caption" tone="secondary">
                          {turn.detail}
                        </AppText>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <AppText variant="caption" tone="secondary">
                  Notación para 4x4, 5x5 y Pyraminx:
                </AppText>
                <View style={styles.turnsList}>
                  {SPECIAL_NOTATIONS.map((item, index) => (
                    <View
                      key={item.symbol}
                      style={[
                        styles.turnRow,
                        index > 0
                          ? {
                              borderTopWidth: tokens.border.hairline,
                              borderTopColor: colors['border-subtle'],
                            }
                          : undefined,
                      ]}
                    >
                      <View
                        style={[styles.turnBadge, { backgroundColor: colors['surface-sunken'] }]}
                      >
                        <AppText variant="caption" style={styles.mono}>
                          {item.symbol}
                        </AppText>
                      </View>
                      <View style={styles.flexOne}>
                        <AppText variant="label">{item.title}</AppText>
                        <AppText variant="caption" tone="secondary">
                          {item.detail}
                        </AppText>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Section 3: Tips */}
            <View style={styles.section}>
              <AppText variant="overline" tone="brand">
                USO DEL CRONÓMETRO
              </AppText>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                {TIPS.map((tip, index) => (
                  <View
                    key={tip}
                    style={[
                      styles.tipRow,
                      index > 0
                        ? {
                            borderTopWidth: tokens.border.hairline,
                            borderTopColor: colors['border-subtle'],
                          }
                        : undefined,
                    ]}
                  >
                    <View style={[styles.tipDot, { backgroundColor: colors.brand }]} />
                    <AppText variant="body-sm" tone="secondary" style={styles.flexOne}>
                      {tip}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.5)',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxHeight: '88%',
    borderWidth: tokens.border.hairline,
    overflow: 'hidden',
  },
  sheetDesktop: {
    maxWidth: 540,
    borderRadius: tokens.radius.lg,
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space['5'],
    paddingVertical: tokens.space['4'],
    borderBottomWidth: tokens.border.hairline,
    gap: tokens.space['3'],
  },
  headerCopy: {
    flex: 1,
    gap: tokens.space['0.5'],
  },
  closeBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.full,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: tokens.space['5'],
    paddingTop: tokens.space['4'],
    paddingBottom: tokens.space['6'],
    gap: tokens.space['5'],
  },
  section: {
    gap: tokens.space['2'],
  },
  stack: {
    gap: tokens.space['2'],
  },
  card: {
    padding: tokens.space['4'],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    gap: tokens.space['2'],
  },
  metricTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  codePill: {
    paddingHorizontal: tokens.space['2'],
    paddingVertical: tokens.space['0.5'],
    borderRadius: tokens.radius.sm,
    minWidth: 42,
    alignItems: 'center',
  },
  mono: {
    fontFamily: tokens.font.family.mono,
  },
  flexOne: {
    flex: 1,
  },
  facesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['3'],
  },
  faceItem: {
    width: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  letterBadge: {
    width: 32,
    height: 32,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnsList: {
    gap: tokens.space['0'],
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    paddingVertical: tokens.space['2'],
  },
  turnBadge: {
    width: 40,
    height: 34,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space['3'],
    paddingVertical: tokens.space['2'],
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: tokens.radius.full,
    marginTop: 9,
  },
});
